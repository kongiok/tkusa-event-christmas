// 核對 Redis 與 Postgres：座位、每個學號的張數必須一致
import { sql } from '../src/db'
import { redis } from '../src/redis'
import { K } from '../src/sale/keys'
import { FLOORS } from '../src/sale/seats'

let problems = 0
const report = (msg: string) => {
  problems++
  console.warn('✗', msg)
}

const pending = Number(await redis.send('ZCARD', [K.pending]))
if (pending > 0) console.warn(`! 尚有 ${pending} 筆待確認訂單，結果可能暫時不一致`)

for (const floor of FLOORS) {
  const free = new Set<string>(await redis.send('ZRANGE', [K.free(floor), '0', '-1']))
  const seats: { label: string; sold: boolean }[] = await sql`
    select s.label,
           exists (select 1 from tickets t where t.seat_label = s.label and t.status = 'active') as sold
    from seats s where s.floor = ${floor} and s.is_sellable`

  for (const s of seats) {
    if (s.sold && free.has(s.label)) report(`${s.label} 已售出卻仍在 Redis 可售清單（可能超賣）`)
    if (!s.sold && !free.has(s.label)) report(`${s.label} 未售出卻不在 Redis 可售清單（座位卡住）`)
  }
  console.log(floor, 'sold', seats.filter((s) => s.sold).length, 'free(redis)', free.size, 'total', seats.length)
}

const dbQty: { student_id: string; qty: number }[] = await sql`
  select o.student_id, count(*)::int as qty
  from tickets t join orders o on o.id = t.order_id
  where t.status = 'active' and o.status <> 'cancelled'
  group by o.student_id`
const redisQty: Record<string, string> = await redis.hgetall(K.studentQty)
const dbMap = new Map(dbQty.map((r) => [r.student_id, r.qty]))

for (const sid of new Set([...dbMap.keys(), ...Object.keys(redisQty)])) {
  const a = dbMap.get(sid) ?? 0
  const b = Number(redisQty[sid] ?? 0)
  if (a !== b) report(`學號 ${sid}：Postgres ${a} 張、Redis ${b} 張`)
  if (a > 4) report(`學號 ${sid} 持有 ${a} 張，超過上限`)
}

console.log(problems === 0 ? '✓ 一致' : `共 ${problems} 項不一致，可在停售後執行 bun run preload 依 Postgres 重建`)
redis.close()
await sql.close()
process.exit(problems === 0 ? 0 : 1)
