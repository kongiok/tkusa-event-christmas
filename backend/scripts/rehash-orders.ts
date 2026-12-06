// 用法：bun run rehash
// 1. 把舊格式序號（例如 1F-000001）換成新格式（12 碼）
// 2. 依「序號＋學號＋姓名」重新計算所有有效訂單的查詢雜湊
// 可重複執行；已是新格式的序號不會改變。執行後舊的序號會失效，請通知持票人。
import { sql } from '../src/db'
import { orderLookupHash } from '../src/security/hash'
import { generateSerial, isSerial } from '../src/serial'

const rows: { id: number; serial_no: string; student_id: string; name: string }[] = await sql`
  select id, serial_no, student_id, name from orders where status <> 'cancelled' order by id`

let reserialized = 0
for (const r of rows) {
  if (isSerial(r.serial_no)) continue
  let serial = generateSerial()
  while ((await sql`select 1 from orders where serial_no = ${serial}`).length > 0) serial = generateSerial()
  await sql`update orders set serial_no = ${serial} where id = ${r.id}`
  console.log(`${r.serial_no} → ${serial}（${r.name}，${r.student_id}）`)
  r.serial_no = serial
  reserialized++
}

for (const r of rows) {
  await sql`update orders set lookup_hash = ${orderLookupHash(r.student_id, r.serial_no, r.name)} where id = ${r.id}`
}

console.log(`reserialized ${reserialized} orders, rehashed ${rows.length} orders`)
await sql.close()
