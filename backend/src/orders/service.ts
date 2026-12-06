import type { TransactionSQL } from 'bun'
import { sql, isUniqueViolation } from '../db'
import { ApiError } from '../http'
import { normalizeName } from '../names'
import { generateSerial, normalizeSerial } from '../serial'
import {
  acquire,
  confirm,
  isSoldOutCached,
  markSoldOut,
  reclaim,
  release,
  reserve,
  transfer,
  type SeatWithScore,
} from '../sale/inventory'
import { describeSeat, parseSeatLabel, type Floor } from '../sale/seats'
import { orderLookupHash } from '../security/hash'
import { config } from '../config'

type OrderStatus = 'active' | 'cancelled'

/** 後台列表的篩選：未領票、已領票（未入場）、已入場、已取消 */
export const ORDER_STATES = ['unclaimed', 'claimed', 'checked_in', 'cancelled'] as const
export type OrderState = (typeof ORDER_STATES)[number]

export function isOrderState(value: unknown): value is OrderState {
  return ORDER_STATES.includes(value as OrderState)
}

interface OrderRow {
  id: number
  serial_no: string
  student_id: string
  name: string
  floor: Floor
  status: OrderStatus
  created_at: Date
  updated_at: Date
  claimed_at: Date | null
  checked_in_at: Date | null
  legacy_pass_id: string | null
}

/** 使用者看得到的訂單資料 */
export interface PublicOrderDto {
  serial: string
  studentId: string
  name: string
  floor: Floor
  status: OrderStatus
  qty: number
  seats: ReturnType<typeof describeSeat>[]
  claimedAt: Date | null
  checkedInAt: Date | null
}

export interface OrderDto extends PublicOrderDto {
  id: number
  createdAt: Date
  updatedAt: Date
  /** 從舊系統匯入時的原票號 */
  legacyPassId: string | null
}

class PendingLost extends Error {}

async function activeSeatsByOrder(db: typeof sql | TransactionSQL, orderIds: number[]) {
  const map = new Map<number, string[]>()
  if (orderIds.length === 0) return map
  const rows: { order_id: number; seat_label: string }[] = await db`
    select t.order_id, t.seat_label
    from tickets t join seats s on s.label = t.seat_label
    where t.order_id in ${db(orderIds)} and t.status = 'active'
    order by s.sort_score`
  for (const r of rows) {
    const list = map.get(r.order_id) ?? []
    list.push(r.seat_label)
    map.set(r.order_id, list)
  }
  return map
}

function toDto(row: OrderRow, seats: string[]): OrderDto {
  return {
    id: row.id,
    serial: row.serial_no,
    studentId: row.student_id,
    name: row.name,
    floor: row.floor,
    status: row.status,
    qty: seats.length,
    seats: seats.map(describeSeat),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    claimedAt: row.claimed_at,
    checkedInAt: row.checked_in_at,
    legacyPassId: row.legacy_pass_id,
  }
}

function toPublic({ id: _id, createdAt: _c, updatedAt: _u, legacyPassId: _l, ...rest }: OrderDto): PublicOrderDto {
  return rest
}

async function withSeats(db: typeof sql | TransactionSQL, rows: OrderRow[]) {
  const seats = await activeSeatsByOrder(
    db,
    rows.map((r) => r.id),
  )
  return rows.map((r) => toDto(r, seats.get(r.id) ?? []))
}

async function findBySerial(serial: string) {
  const rows: OrderRow[] = await sql`select * from orders where serial_no = ${serial}`
  return rows[0] ? (await withSeats(sql, rows))[0] : null
}

/** 依序號＋學號＋姓名的雜湊找訂單；找不到或已取消時回傳 null */
async function findByCredentials(serial: string, studentId: string, name: string) {
  const hash = orderLookupHash(studentId, serial, name)
  const rows: OrderRow[] = await sql`
    select * from orders
    where lookup_hash = ${hash} and student_id = ${studentId} and serial_no = ${serial} and status = 'active'`
  return rows[0] ? (await withSeats(sql, rows))[0]! : null
}

// ==================== 使用者：下單 ====================

export async function placeOrder(input: {
  studentId: string
  name: string
  floor: Floor
  qty: number
  requestId?: string
}) {
  if (isSoldOutCached(input.floor)) {
    throw new ApiError(409, 'SOLD_OUT', `${input.floor} 已額滿`, { left: 0 })
  }

  const res = await reserve({
    studentId: input.studentId,
    floor: input.floor,
    qty: input.qty,
    name: input.name,
    serial: generateSerial(),
    requestId: input.requestId ?? crypto.randomUUID(),
  })

  switch (res.r) {
    case 'NOT_OPEN':
      throw new ApiError(403, 'NOT_OPEN', '尚未開賣或已截止')
    case 'LIMIT_EXCEEDED': {
      const remaining = Math.max(res.max - res.held, 0)
      throw new ApiError(
        409,
        'LIMIT_EXCEEDED',
        remaining > 0
          ? `您已持有 ${res.held} 張，最多還能再索 ${remaining} 張`
          : `每個學號最多 ${res.max} 張，您已達上限`,
        { held: res.held, max: res.max },
      )
    }
    case 'SOLD_OUT':
      if (res.left === 0) markSoldOut(input.floor)
      throw new ApiError(
        409,
        'SOLD_OUT',
        res.left > 0 ? `${input.floor} 僅剩 ${res.left} 張，請減少張數` : `${input.floor} 已額滿`,
        { left: res.left },
      )
    case 'REPLAY': {
      const order = await findBySerial(res.res.serial)
      if (!order) throw new ApiError(409, 'PROCESSING', '訂單處理中，請稍後至查詢頁確認')
      return { order: toPublic(order), adjacent: res.res.adjacent }
    }
    case 'OK':
      break
  }

  try {
    await sql.begin(async (tx) => {
      const [o]: { id: number }[] = await tx`
        insert into orders (serial_no, student_id, name, floor, lookup_hash)
        values (${res.serial}, ${input.studentId}, ${input.name}, ${input.floor},
                ${orderLookupHash(input.studentId, res.serial, input.name)})
        returning id`
      await tx`insert into tickets ${tx(res.seats.map((label) => ({ order_id: o!.id, seat_label: label })))}`
      // 與回收程式互斥：回收程式已搶先釋放座位時，這筆訂單必須作廢
      if (!(await confirm(res.serial))) throw new PendingLost()
    })
  } catch (err) {
    if (!(err instanceof PendingLost)) {
      await reclaim(res.serial, input.floor).catch((e) => console.error('[order] reclaim failed', res.serial, e))
    }
    console.error('[order] persist failed', res.serial, err)
    throw new ApiError(503, 'RETRY', '系統忙碌，請重新送出')
  }

  return {
    order: {
      serial: res.serial,
      studentId: input.studentId,
      name: input.name,
      floor: input.floor,
      status: 'active',
      qty: res.seats.length,
      seats: res.seats.map(describeSeat),
      claimedAt: null,
      checkedInAt: null,
    } satisfies PublicOrderDto,
    adjacent: res.adjacent,
  }
}

// ==================== 使用者：查詢 ====================

/** 序號＋學號＋姓名比對通過才回傳訂單 */
export async function lookupOrder(serial: string, studentId: string, name: string) {
  const order = await findByCredentials(serial, studentId, name)
  if (!order) throw new ApiError(404, 'NOT_FOUND', '查無訂單，請確認序號、學號與姓名')
  return toPublic(order)
}

// ==================== 管理員 ====================

/** 掃描 QR Code 或手動輸入後核對，通過才回傳訂單供領票、入場確認 */
export async function verifyTicket(serial: string, studentId: string, name: string) {
  const order = await findByCredentials(serial, studentId, name)
  if (!order) throw new ApiError(404, 'NOT_FOUND', '驗證失敗：票券不存在、已取消或資料不符')
  return order
}

/** 管理員依學號＋姓名找出該使用者的所有訂單（含已取消），用來告知序號 */
export async function findOrdersForAdmin(studentId: string, name: string) {
  const target = normalizeName(name)
  const rows: OrderRow[] = await sql`select * from orders where student_id = ${studentId} order by id desc`
  const matched = rows.filter((r) => normalizeName(r.name) === target)
  return withSeats(sql, matched)
}

function stateCondition(state: OrderState | undefined) {
  switch (state) {
    case 'unclaimed':
      return sql`and status = 'active' and claimed_at is null and checked_in_at is null`
    case 'claimed':
      return sql`and status = 'active' and claimed_at is not null and checked_in_at is null`
    case 'checked_in':
      return sql`and status = 'active' and checked_in_at is not null`
    case 'cancelled':
      return sql`and status = 'cancelled'`
    case undefined:
      return sql``
  }
}

export async function listOrders(params: {
  q?: string
  state?: OrderState
  floor?: string
  page: number
  pageSize: number
}) {
  const q = params.q?.trim()
  const qSerial = q ? normalizeSerial(q) : ''
  const conditions = [
    q
      ? sql`and (student_id like ${q + '%'} or serial_no like ${qSerial + '%'} or name ilike ${'%' + q + '%'}
                 or legacy_pass_id = ${q.toUpperCase()})`
      : sql``,
    stateCondition(params.state),
    params.floor ? sql`and floor = ${params.floor}` : sql``,
  ]
  const offset = (params.page - 1) * params.pageSize

  const [rows, [count]]: [OrderRow[], { total: number }[]] = await Promise.all([
    sql`select * from orders where true ${conditions[0]} ${conditions[1]} ${conditions[2]}
        order by id desc limit ${params.pageSize} offset ${offset}`,
    sql`select count(*)::int as total from orders where true ${conditions[0]} ${conditions[1]} ${conditions[2]}`,
  ])
  return { items: await withSeats(sql, rows), total: count?.total ?? 0, page: params.page, pageSize: params.pageSize }
}

export async function getOrder(id: number) {
  const rows: OrderRow[] = await sql`select * from orders where id = ${id}`
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', '查無訂單')
  return (await withSeats(sql, rows))[0]!
}

export async function getAuditLogs(orderId: number) {
  return sql`
    select l.id, l.action, l.before, l.after, l.created_at, u.student_id as admin_student_id
    from audit_logs l left join admin_users u on u.id = l.admin_id
    where l.order_id = ${orderId} order by l.id desc`
}

async function lockOrder(tx: TransactionSQL, id: number) {
  const rows: OrderRow[] = await tx`select * from orders where id = ${id} for update`
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', '查無訂單')
  return rows[0]
}

async function audit(
  tx: TransactionSQL,
  adminId: number,
  action: string,
  orderId: number,
  before: unknown = null,
  after: unknown = null,
) {
  const json = (v: unknown) => (v === null ? null : tx.json(v))
  await tx`insert into audit_logs (admin_id, action, order_id, before, after)
           values (${adminId}, ${action}, ${orderId}, ${json(before)}, ${json(after)})`
}

async function seatScores(
  db: typeof sql | TransactionSQL,
  labels: string[],
  requireSellable = true,
): Promise<(SeatWithScore & { sellable: boolean })[]> {
  if (labels.length === 0) return []
  const rows: { label: string; sort_score: number; is_sellable: boolean }[] = await db`
    select label, sort_score, is_sellable from seats where label in ${db(labels)}`
  const byLabel = new Map(rows.map((r) => [r.label, r]))
  return labels.map((label) => {
    const row = byLabel.get(label)
    if (!row || (requireSellable && !row.is_sellable)) {
      throw new ApiError(400, 'INVALID_SEAT', `座位 ${label} 不存在或不開放`)
    }
    return { label, score: row.sort_score, sellable: row.is_sellable }
  })
}

/** 修改姓名、學號。查詢雜湊包含學號與姓名，因此兩者任一改變都會重新計算雜湊。 */
export async function updateOrder(id: number, patch: { name?: string; studentId?: string }, adminId: number) {
  // 交易失敗時需要還原的 Redis 變更
  const undo: { transferred?: { from: string; to: string; qty: number } } = {}

  await sql
    .begin(async (tx) => {
      const order = await lockOrder(tx, id)
      const before = { name: order.name, studentId: order.student_id }
      const after = { name: patch.name ?? order.name, studentId: patch.studentId ?? order.student_id }
      const studentChanged = after.studentId !== before.studentId

      if (studentChanged && order.status !== 'cancelled') {
        const qty = (await activeSeatsByOrder(tx, [id])).get(id)?.length ?? 0
        const r = await transfer(before.studentId, after.studentId, qty)
        if (r.r === 'LIMIT_EXCEEDED') {
          throw new ApiError(409, 'LIMIT_EXCEEDED', `學號 ${after.studentId} 已持有 ${r.held} 張，加上此訂單會超過 ${r.max} 張`)
        }
        undo.transferred = { from: before.studentId, to: after.studentId, qty }
      }

      await tx`update orders set name = ${after.name}, student_id = ${after.studentId},
                                 lookup_hash = ${orderLookupHash(after.studentId, order.serial_no, after.name)},
                                 updated_at = now()
               where id = ${id}`
      await audit(tx, adminId, 'update', id, before, after)
    })
    .catch(async (err: unknown) => {
      const t = undo.transferred
      if (t) await transfer(t.to, t.from, t.qty, true).catch((e) => console.error('[admin] transfer rollback failed', id, e))
      throw err
    })

  return getOrder(id)
}

/** 指定新的座位清單（可改樓層、增減張數） */
export async function changeSeats(id: number, labels: string[], adminId: number) {
  const unique = [...new Set(labels)]
  if (unique.length !== labels.length) throw new ApiError(400, 'INVALID_SEAT', '座位重複')
  if (unique.length < 1 || unique.length > config.maxPerStudent) {
    throw new ApiError(400, 'INVALID_QTY', `張數須為 1 到 ${config.maxPerStudent} 張`)
  }
  const floors = new Set(unique.map((l) => parseSeatLabel(l)?.floor))
  const newFloor = [...floors][0]
  if (floors.size !== 1 || !newFloor) throw new ApiError(400, 'INVALID_SEAT', '同一筆訂單的座位須在同一樓層')

  // 交易失敗時需要還原的 Redis 變更
  const undo: { acquired?: { studentId: string; delta: number; seats: SeatWithScore[] } } = {}

  const toRelease = await sql
    .begin(async (tx) => {
      const order = await lockOrder(tx, id)
      if (order.status !== 'active') throw new ApiError(409, 'INVALID_STATUS', '訂單已取消')
      if (order.claimed_at || order.checked_in_at) {
        throw new ApiError(409, 'INVALID_STATUS', '已領票或已入場的訂單不能換座位')
      }

      const oldLabels = (await activeSeatsByOrder(tx, [id])).get(id) ?? []
      const newSeats = await seatScores(tx, unique)
      const oldSeats = await seatScores(tx, oldLabels, false)
      const adding = newSeats.filter((s) => !oldLabels.includes(s.label))
      const removing = oldSeats.filter((s) => !unique.includes(s.label))
      // 已設為不開放的座位不放回可售清單
      const releasable = removing.filter((s) => s.sellable)
      const delta = unique.length - oldLabels.length

      const r = await acquire(
        newFloor,
        order.student_id,
        delta,
        adding.map((s) => s.label),
      )
      if (r.r === 'LIMIT_EXCEEDED') throw new ApiError(409, 'LIMIT_EXCEEDED', `此學號已持有 ${r.held} 張，最多 ${r.max} 張`)
      if (r.r === 'SEAT_TAKEN') throw new ApiError(409, 'SEAT_TAKEN', `座位 ${r.seat} 已被佔用`)
      undo.acquired = { studentId: order.student_id, delta, seats: adding }

      if (removing.length > 0) {
        await tx`update tickets set status = 'cancelled'
                 where order_id = ${id} and status = 'active' and seat_label in ${tx(removing.map((s) => s.label))}`
      }
      if (adding.length > 0) {
        await tx`insert into tickets ${tx(adding.map((s) => ({ order_id: id, seat_label: s.label })))}`
      }
      await tx`update orders set floor = ${newFloor}, updated_at = now() where id = ${id}`
      await audit(tx, adminId, 'change_seats', id, { floor: order.floor, seats: oldLabels }, { floor: newFloor, seats: unique })

      return { floor: order.floor, studentId: order.student_id, delta: -delta, seats: releasable }
    })
    .catch(async (err: unknown) => {
      const a = undo.acquired
      if (a) {
        await release(newFloor, a.studentId, a.delta, a.seats).catch((e) =>
          console.error('[admin] acquire rollback failed', id, e),
        )
      }
      if (isUniqueViolation(err)) throw new ApiError(409, 'SEAT_TAKEN', '座位已被其他訂單使用')
      throw err
    })

  // 資料庫確定更新後才釋放舊座位，避免被別人先搶走
  await release(toRelease.floor, toRelease.studentId, toRelease.delta, toRelease.seats).catch((e) =>
    console.error('[admin] release after change failed', id, e),
  )
  return getOrder(id)
}

/** 取消訂單（保留紀錄，座位放回可售） */
export async function cancelOrder(id: number, adminId: number) {
  const toRelease = await sql.begin(async (tx) => {
    const order = await lockOrder(tx, id)
    if (order.status === 'cancelled') throw new ApiError(409, 'INVALID_STATUS', '訂單已取消')
    const labels = (await activeSeatsByOrder(tx, [id])).get(id) ?? []
    const seats = await seatScores(tx, labels, false)

    await tx`update tickets set status = 'cancelled' where order_id = ${id} and status = 'active'`
    await tx`update orders set status = 'cancelled', updated_at = now() where id = ${id}`
    await audit(tx, adminId, 'cancel', id, { status: order.status, seats: labels }, { status: 'cancelled' })
    return { floor: order.floor, studentId: order.student_id, qty: labels.length, seats: seats.filter((s) => s.sellable) }
  })

  await release(toRelease.floor, toRelease.studentId, toRelease.qty, toRelease.seats).catch((e) =>
    console.error('[admin] release after cancel failed', id, e),
  )
  return getOrder(id)
}

/** 領取紙本票 */
export async function claimTicket(id: number, adminId: number) {
  await sql.begin(async (tx) => {
    const order = await lockOrder(tx, id)
    if (order.status !== 'active') throw new ApiError(409, 'INVALID_STATUS', '訂單已取消')
    if (order.claimed_at) throw new ApiError(409, 'ALREADY_CLAIMED', '此訂單已領取紙本票')
    await tx`update orders set claimed_at = now(), updated_at = now() where id = ${id}`
    await audit(tx, adminId, 'claim', id)
  })
  return getOrder(id)
}

/** 入場 */
export async function checkIn(id: number, adminId: number) {
  await sql.begin(async (tx) => {
    const order = await lockOrder(tx, id)
    if (order.status !== 'active') throw new ApiError(409, 'INVALID_STATUS', '訂單已取消')
    if (order.checked_in_at) throw new ApiError(409, 'ALREADY_CHECKED_IN', '此訂單已入場')
    await tx`update orders set checked_in_at = now(), updated_at = now() where id = ${id}`
    await audit(tx, adminId, 'check_in', id)
  })
  return getOrder(id)
}

/** 撤銷領票紀錄（誤按核發時使用） */
export async function revokeClaim(id: number, adminId: number) {
  await sql.begin(async (tx) => {
    const order = await lockOrder(tx, id)
    if (order.status !== 'active') throw new ApiError(409, 'INVALID_STATUS', '訂單已取消')
    if (!order.claimed_at) throw new ApiError(409, 'NOT_CLAIMED', '此訂單尚未領票')
    await tx`update orders set claimed_at = null, updated_at = now() where id = ${id}`
    await audit(tx, adminId, 'revoke_claim', id, { claimedAt: order.claimed_at }, { claimedAt: null })
  })
  return getOrder(id)
}

/** 撤銷入場紀錄（誤按入場時使用） */
export async function revokeCheckIn(id: number, adminId: number) {
  await sql.begin(async (tx) => {
    const order = await lockOrder(tx, id)
    if (order.status !== 'active') throw new ApiError(409, 'INVALID_STATUS', '訂單已取消')
    if (!order.checked_in_at) throw new ApiError(409, 'NOT_CHECKED_IN', '此訂單尚未入場')
    await tx`update orders set checked_in_at = null, updated_at = now() where id = ${id}`
    await audit(tx, adminId, 'revoke_check_in', id, { checkedInAt: order.checked_in_at }, { checkedInAt: null })
  })
  return getOrder(id)
}
