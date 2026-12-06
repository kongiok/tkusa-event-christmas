import { config } from '../config'
import { sql } from '../db'
import { redis } from '../redis'
import { confirm, reclaim, type PendingOrder } from './inventory'
import { K } from './keys'

const instanceId = crypto.randomUUID()

/**
 * 回收「已在 Redis 扣座位，但 API 來不及寫入 Postgres」的訂單（例如寫入途中主機當機）。
 * 多台主機同時跑時，用鎖確保同一時間只有一台在處理。
 */
export async function reapPendingOrders() {
  const locked = await redis.set(K.reaperLock, instanceId, 'PX', '4000', 'NX')
  if (!locked) return

  const cutoff = Date.now() - config.pendingTimeoutMs
  const serials: string[] = await redis.send('ZRANGE', [K.pending, '-inf', String(cutoff), 'BYSCORE', 'LIMIT', '0', '100'])

  for (const serial of serials) {
    try {
      const [exists] = await sql`select 1 from orders where serial_no = ${serial}`
      if (exists) {
        await confirm(serial)
        continue
      }
      const raw = await redis.hget(K.pendingData, serial)
      if (!raw) {
        await redis.send('ZREM', [K.pending, serial])
        continue
      }
      const order = JSON.parse(raw) as PendingOrder
      if (await reclaim(serial, order.floor)) {
        console.warn('[reaper] reclaimed', serial, order.seats.join(','))
      }
    } catch (err) {
      console.error('[reaper] failed', serial, err)
    }
  }
}

export function startReaper(intervalMs = 5_000) {
  const timer = setInterval(() => {
    reapPendingOrders().catch((err) => console.error('[reaper]', err))
  }, intervalMs)
  timer.unref?.()
  return timer
}
