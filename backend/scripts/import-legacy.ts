// 匯入舊系統（Firebase Realtime Database 匯出檔）的訂單。
//
// 用法：
//   bun run import:legacy <匯出檔.json>                     預覽：只顯示會怎麼匯入，不寫入
//   bun run import:legacy <匯出檔.json> --apply [--out 檔名]  寫入資料庫，並輸出新舊序號對照表（CSV）
//
// 規則：
//   - 依下單時間（serverTimestamp）排序，越早下單越前面的座位；同一筆訂單盡量排在同一排相鄰
//   - 每筆訂單產生新的 12 碼序號，舊票號存在 legacy_pass_id
//   - 每個學號最多保留最早的 maxPerStudent 張，超過的部分不匯入（整筆或減少張數）
//   - EXCLUDED_PASS_IDS 內的測試訂單、學號不是 9 位數字的訂單不匯入
//   - 舊系統已領紙本票的訂單，claimed_at 設為匯入時間
//
// 必須在「正式環境」執行：查詢雜湊使用伺服器的 LOOKUP_HASH_KEY，換環境就查不到票。
// （在本機演練時可加上 --allow-non-production）
// 必須在停售、且資料庫還沒有任何有效票券時執行；完成後執行 bun run preload 重建 Redis。
//
// 輸出的 CSV 含姓名、學號，檔名預設以 .bak.csv 結尾（已被 .gitignore 排除），用完請刪除。
import { config } from '../src/config'
import { sql } from '../src/db'
import { redis } from '../src/redis'
import { getSaleMeta } from '../src/sale/inventory'
import { FLOORS, type Floor } from '../src/sale/seats'
import { orderLookupHash } from '../src/security/hash'
import { formatSerial, generateSerial } from '../src/serial'

/** 經人工確認的測試訂單 */
const EXCLUDED_PASS_IDS = new Set(['TKU2026-210279', 'TKU2026-546889', 'TKU2026-765954', 'TKU2026-783934'])

interface LegacyOrder {
  passId: string
  studentId: string
  name: string
  qty: number
  seatCode: string
  claimedPaperTicket: boolean
  serverTimestamp: number
}

interface Plan {
  legacy: LegacyOrder
  floor: Floor
  qty: number
  seats: string[]
  serial: string
  note: string
}

const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--out')
const apply = args.includes('--apply')
const outIndex = args.indexOf('--out')
const outFile = outIndex >= 0 ? args[outIndex + 1] : 'legacy-import-result.bak.csv'

if (!file) {
  console.error('用法：bun run import:legacy <匯出檔.json> [--apply] [--out 檔名]')
  process.exit(1)
}

// ---------- 讀取與篩選 ----------

const raw = await Bun.file(file).json()
const legacyOrders: LegacyOrder[] = Object.values(raw?.tku_concert?.orders ?? {})
if (legacyOrders.length === 0) {
  console.error('匯出檔中找不到 tku_concert.orders')
  process.exit(1)
}
legacyOrders.sort((a, b) => a.serverTimestamp - b.serverTimestamp || a.passId.localeCompare(b.passId))

const excluded: { legacy: LegacyOrder; reason: string }[] = []
const accepted: { legacy: LegacyOrder; floor: Floor; qty: number; note: string }[] = []
const held = new Map<string, number>()

for (const o of legacyOrders) {
  const studentId = String(o.studentId ?? '').trim()
  const name = String(o.name ?? '').trim()
  let reason = ''
  if (EXCLUDED_PASS_IDS.has(o.passId)) reason = '測試訂單'
  else if (!/^\d{9}$/.test(studentId)) reason = '學號不是 9 位數字'
  else if (!name || name.length > 30) reason = '姓名空白或超過 30 字'
  else if (!(FLOORS as readonly string[]).includes(o.seatCode)) reason = `未知樓層 ${o.seatCode}`
  else if (!Number.isInteger(o.qty) || o.qty < 1) reason = `張數錯誤 ${o.qty}`
  if (reason) {
    excluded.push({ legacy: o, reason })
    continue
  }

  const already = held.get(studentId) ?? 0
  const qty = Math.min(o.qty, config.maxPerStudent - already)
  if (qty <= 0) {
    excluded.push({ legacy: o, reason: `學號已持有 ${config.maxPerStudent} 張` })
    continue
  }
  held.set(studentId, already + qty)
  accepted.push({
    legacy: { ...o, studentId, name },
    floor: o.seatCode as Floor,
    qty,
    note: qty < o.qty ? `超過每人 ${config.maxPerStudent} 張上限，由 ${o.qty} 張減為 ${qty} 張` : '',
  })
}

// ---------- 配位：依下單順序，盡量找同一排相鄰的空位 ----------

const freeRows: { floor: Floor; label: string; sort_score: number }[] = await sql`
  select s.floor, s.label, s.sort_score from seats s
  where s.is_sellable
    and not exists (select 1 from tickets t where t.seat_label = s.label and t.status = 'active')
  order by s.floor, s.sort_score`
const free = new Map<Floor, { label: string; score: number }[]>(
  FLOORS.map((f) => [f, freeRows.filter((r) => r.floor === f).map((r) => ({ label: r.label, score: r.sort_score }))]),
)

function takeSeats(floor: Floor, qty: number) {
  const list = free.get(floor)!
  if (list.length < qty) return null
  // 第一組分數連續（同一排相鄰）的空位；找不到就取最前面的 qty 個
  let start = 0
  for (let i = 0; i + qty <= list.length; i++) {
    if (list[i + qty - 1]!.score - list[i]!.score === qty - 1) {
      start = i
      break
    }
  }
  return list.splice(start, qty).map((s) => s.label)
}

const usedSerials = new Set<string>()
function newSerial() {
  let serial = generateSerial()
  while (usedSerials.has(serial)) serial = generateSerial()
  usedSerials.add(serial)
  return serial
}

const plans: Plan[] = []
const noSeat: typeof accepted = []
for (const a of accepted) {
  const seats = takeSeats(a.floor, a.qty)
  if (!seats) {
    noSeat.push(a)
    continue
  }
  plans.push({ ...a, seats, serial: newSerial() })
}

// ---------- 報告 ----------

const sum = (list: { qty: number }[]) => list.reduce((n, x) => n + x.qty, 0)
const trimmed = plans.filter((p) => p.note)

console.log(`舊訂單 ${legacyOrders.length} 筆 / ${sum(legacyOrders)} 張`)
console.log(`匯入   ${plans.length} 筆 / ${sum(plans)} 張`)
for (const f of FLOORS) {
  const onFloor = plans.filter((p) => p.floor === f)
  console.log(`  ${f}：${onFloor.length} 筆 / ${sum(onFloor)} 張，匯入後剩 ${free.get(f)!.length} 個空位`)
}
console.log(`\n不匯入 ${excluded.length} 筆：`)
for (const { legacy: o, reason } of excluded) {
  console.log(`  ${o.passId}  ${o.studentId}  ${o.qty} 張  ${reason}`)
}
console.log(`\n減少張數 ${trimmed.length} 筆（詳見匯入後的 CSV）：`)
for (const p of trimmed) console.log(`  ${p.legacy.passId}  ${p.legacy.studentId}  ${p.note}`)
if (noSeat.length > 0) {
  console.error(`\n✗ 座位不足，${noSeat.length} 筆 / ${sum(noSeat)} 張無法配位（請確認座位表）`)
}

// ---------- 前置檢查 ----------

const problems: string[] = []
if (noSeat.length > 0) problems.push('座位不足')
const meta = await getSaleMeta()
if (meta.status === 'open') problems.push('目前開賣中，請先執行 bun run sale close')
const [activeRow] = (await sql`select count(*)::int as active from tickets where status = 'active'`) as { active: number }[]
const active = activeRow?.active ?? 0
if (active > 0) problems.push(`資料庫已有 ${active} 張有效票券；匯入須在全新的資料庫上執行，才能依下單順序配位`)
const [importedRow] = (await sql`select count(*)::int as imported from orders where legacy_pass_id is not null`) as {
  imported: number
}[]
const imported = importedRow?.imported ?? 0
if (imported > 0) problems.push(`已匯入過 ${imported} 筆舊訂單，不可重複匯入`)
if (!config.production) problems.push('NODE_ENV 不是 production：查詢雜湊會使用目前環境的金鑰，正式環境將查不到這些票')

if (problems.length > 0) {
  console.log('\n注意：')
  for (const p of problems) console.log(`  - ${p}`)
}

if (!apply) {
  console.log('\n這是預覽，沒有寫入任何資料。確認無誤後加上 --apply 執行。')
  await finish(0)
}

const blocking = problems.filter((p) => !p.startsWith('NODE_ENV') || !args.includes('--allow-non-production'))
if (blocking.length > 0) {
  console.error('\n✗ 有上述問題，未寫入任何資料。')
  await finish(1)
}

// ---------- 寫入 ----------

await sql.begin(async (tx) => {
  for (const p of plans) {
    const o = p.legacy
    const createdAt = new Date(o.serverTimestamp)
    const [row] = (await tx`
      insert into orders (serial_no, student_id, name, floor, lookup_hash, created_at, updated_at, claimed_at, legacy_pass_id)
      values (${p.serial}, ${o.studentId}, ${o.name}, ${p.floor}, ${orderLookupHash(o.studentId, p.serial, o.name)},
              ${createdAt}, now(), ${o.claimedPaperTicket ? new Date() : null}, ${o.passId})
      returning id`) as { id: number }[]
    await tx`insert into tickets ${tx(p.seats.map((label) => ({ order_id: row!.id, seat_label: label })))}`
    await tx`insert into audit_logs (admin_id, action, order_id, before, after)
             values (null, 'import', ${row!.id},
                     ${tx.json({ passId: o.passId, qty: o.qty })},
                     ${tx.json({ serial: p.serial, seats: p.seats })})`
  }
})

const csvCell = (v: unknown) => `"${String(v).replaceAll('"', '""')}"`
const header = ['舊票號', '新序號', '學號', '姓名', '樓層', '原張數', '匯入張數', '座位', '備註']
const lines = [
  header,
  ...plans.map((p) => [
    p.legacy.passId,
    formatSerial(p.serial),
    p.legacy.studentId,
    p.legacy.name,
    p.floor,
    p.legacy.qty,
    p.qty,
    p.seats.join(' '),
    p.note,
  ]),
  ...excluded.map(({ legacy: o, reason }) => [o.passId, '', o.studentId, o.name, o.seatCode, o.qty, 0, '', `未匯入：${reason}`]),
].map((cols) => cols.map(csvCell).join(','))
// 加上 BOM，Excel 開啟中文才不會亂碼
await Bun.write(outFile!, '﻿' + lines.join('\r\n') + '\r\n')

console.log(`\n✓ 已匯入 ${plans.length} 筆 / ${sum(plans)} 張`)
console.log(`✓ 新舊序號對照表：${outFile}（含個資，通知完畢請刪除）`)
console.log('下一步：bun run preload')
await finish(0)

async function finish(code: number): Promise<never> {
  redis.close()
  await sql.close()
  process.exit(code)
}
