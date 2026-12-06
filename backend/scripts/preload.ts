// 依 Postgres 重建 Redis 的搶票資料。開賣中禁止執行。
// 用法：bun run preload [--force]   （--force：忽略尚未確認的 pending 訂單）
import { config } from '../src/config'
import { sql } from '../src/db'
import { redis } from '../src/redis'
import { getSaleMeta } from '../src/sale/inventory'
import { K } from '../src/sale/keys'
import { FLOORS } from '../src/sale/seats'

const force = process.argv.includes('--force')

const meta = await getSaleMeta()
if (meta.status === 'open') {
  console.error('開賣中，請先執行 bun run sale close')
  process.exit(1)
}
const pending = Number(await redis.send('ZCARD', [K.pending]))
if (pending > 0 && !force) {
  console.error(`還有 ${pending} 筆尚未確認的訂單，請等待回收或加上 --force`)
  process.exit(1)
}

const free: { floor: string; label: string; sort_score: number }[] = await sql`
  select s.floor, s.label, s.sort_score from seats s
  where s.is_sellable
    and not exists (select 1 from tickets t where t.seat_label = s.label and t.status = 'active')
  order by s.floor, s.sort_score`
const totals: { floor: string; total: number }[] = await sql`
  select floor, count(*)::int as total from seats where is_sellable group by floor`
const held: { student_id: string; qty: number }[] = await sql`
  select o.student_id, count(*)::int as qty
  from tickets t join orders o on o.id = t.order_id
  where t.status = 'active' and o.status <> 'cancelled'
  group by o.student_id`
await redis.del(
  ...FLOORS.map((f) => K.free(f)),
  K.studentQty,
  K.pending,
  K.pendingData,
)

for (const floor of FLOORS) {
  const seats = free.filter((s) => s.floor === floor)
  for (let i = 0; i < seats.length; i += 500) {
    const chunk = seats.slice(i, i + 500).flatMap((s) => [String(s.sort_score), s.label])
    await redis.send('ZADD', [K.free(floor), ...chunk])
  }
}
for (let i = 0; i < held.length; i += 500) {
  const chunk = held.slice(i, i + 500).flatMap((h) => [h.student_id, String(h.qty)])
  await redis.send('HSET', [K.studentQty, ...chunk])
}
await redis.send('HSET', [
  K.meta,
  'max_per_student',
  String(config.maxPerStudent),
  ...FLOORS.flatMap((f) => [`total:${f}`, String(totals.find((t) => t.floor === f)?.total ?? 0)]),
])
await redis.send('HSETNX', [K.meta, 'status', 'pending'])

for (const floor of FLOORS) {
  const left = await redis.send('ZCARD', [K.free(floor)])
  console.log(floor, 'free', left, '/', totals.find((t) => t.floor === floor)?.total ?? 0)
}
console.log('students with tickets', held.length)

redis.close()
await sql.close()
