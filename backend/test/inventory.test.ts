// 直接對 Redis / Valkey 測試 Lua 腳本（不需 Postgres）。
// 使用 TEST_REDIS_URL（預設 db 15），每個測試前會清空該 db。
import { beforeEach, describe, expect, test } from 'bun:test'

Bun.env.REDIS_URL = Bun.env.TEST_REDIS_URL ?? 'redis://localhost:6379/15'

const { redis } = await import('../src/redis')
const inv = await import('../src/sale/inventory')
const { K } = await import('../src/sale/keys')
const { seatLabel, seatScore } = await import('../src/sale/seats')
const { generateSerial } = await import('../src/serial')

async function setup(rows: number, cols: number, taken: string[] = []) {
  await redis.send('FLUSHDB', [])
  const args: string[] = []
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      const label = seatLabel('1F', r, c)
      if (!taken.includes(label)) args.push(String(seatScore(r, c)), label)
    }
  }
  if (args.length) await redis.send('ZADD', [K.free('1F'), ...args])
  await redis.send('HSET', [K.meta, 'status', 'open', 'open_at', '0', 'max_per_student', '4'])
}

const order = (studentId: string, qty: number, requestId: string = crypto.randomUUID()) =>
  inv.reserve({ studentId, floor: '1F', qty, name: 'T', serial: generateSerial(), requestId })

/** 下單並確認成功，回傳型別會收窄為成功的結果 */
const orderOk = async (...args: Parameters<typeof order>) => {
  const r = await order(...args)
  if (r.r !== 'OK') throw new Error(`預期下單成功，實際為 ${r.r}`)
  return r
}

const sid = (n: number) => String(400000000 + n)

describe('reserve', () => {
  beforeEach(() => setup(2, 10))

  test('分配同一排相鄰座位，且從第一排開始', async () => {
    const r = await order(sid(1), 3)
    expect(r).toMatchObject({ r: 'OK', adjacent: true, seats: ['1F-01-01', '1F-01-02', '1F-01-03'] })
  })

  test('同排剩餘不足時換到下一排，不跨排拆開', async () => {
    await order(sid(1), 4)
    await order(sid(2), 4)
    const r = await order(sid(3), 3) // 第一排只剩 2 個
    expect(r).toMatchObject({ r: 'OK', adjacent: true, seats: ['1F-02-01', '1F-02-02', '1F-02-03'] })
    const r2 = await order(sid(4), 2) // 第一排剩下的 2 個會被補上
    expect(r2).toMatchObject({ r: 'OK', seats: ['1F-01-09', '1F-01-10'] })
  })

  test('找不到相鄰座位時，依序分配分散座位', async () => {
    const taken: string[] = []
    for (let r = 1; r <= 2; r++) for (let c = 1; c <= 10; c += 2) taken.push(seatLabel('1F', r, c))
    await setup(2, 10, taken)
    const r = await order(sid(1), 2)
    expect(r).toMatchObject({ r: 'OK', adjacent: false, seats: ['1F-01-02', '1F-01-04'] })
  })

  test('每個學號累計最多 4 張', async () => {
    expect((await order(sid(1), 3)).r).toBe('OK')
    expect(await order(sid(1), 2)).toEqual({ r: 'LIMIT_EXCEEDED', held: 3, max: 4 })
    expect((await order(sid(1), 1)).r).toBe('OK')
    expect(await order(sid(1), 1)).toEqual({ r: 'LIMIT_EXCEEDED', held: 4, max: 4 })
  })

  test('剩餘不足時回報剩餘張數', async () => {
    for (let i = 0; i < 4; i++) await order(sid(i), 4)
    await order(sid(4), 3) // 20 個座位剩 1 個
    expect(await order(sid(9), 2)).toEqual({ r: 'SOLD_OUT', left: 1 })
    expect((await order(sid(10), 1)).r).toBe('OK')
    expect(await order(sid(11), 1)).toEqual({ r: 'SOLD_OUT', left: 0 })
  })

  test('未開賣時拒絕', async () => {
    await redis.send('HSET', [K.meta, 'open_at', String(Date.now() + 60_000)])
    expect(await order(sid(1), 1)).toEqual({ r: 'NOT_OPEN' })
  })

  test('相同 requestId 重送時回傳同一筆結果', async () => {
    const a = await orderOk(sid(1), 2, 'req-12345678')
    const b = await order(sid(1), 2, 'req-12345678')
    expect(b).toEqual({ r: 'REPLAY', res: a })
    expect(await redis.hget(K.studentQty, sid(1))).toBe('2')
  })
})

describe('confirm / reclaim', () => {
  beforeEach(() => setup(1, 10))

  test('回收未確認訂單：座位放回原位、張數扣回', async () => {
    const r = await orderOk(sid(1), 3, 'req-reclaim1')
    expect(await inv.reclaim(r.serial, '1F')).toBe(true)
    expect(Number(await redis.send('ZCARD', [K.free('1F')]))).toBe(10)
    expect(await redis.send('ZSCORE', [K.free('1F'), '1F-01-03'])).toBe(1003)
    expect(await redis.hget(K.studentQty, sid(1))).toBeNull()
    // 防重送紀錄一併清除，重送會重新下單
    expect((await order(sid(1), 3, 'req-reclaim1')).r).toBe('OK')
  })

  test('confirm 與 reclaim 互斥', async () => {
    const r = await orderOk(sid(1), 2)
    expect(await inv.confirm(r.serial)).toBe(true)
    expect(await inv.reclaim(r.serial, '1F')).toBe(false)
    expect(Number(await redis.send('ZCARD', [K.free('1F')]))).toBe(8)

    const r2 = await orderOk(sid(2), 2)
    expect(await inv.reclaim(r2.serial, '1F')).toBe(true)
    expect(await inv.confirm(r2.serial)).toBe(false)
  })
})

describe('acquire / release / transfer', () => {
  beforeEach(() => setup(1, 10))

  test('指定座位被佔用時拒絕，且不改動任何資料', async () => {
    await order(sid(1), 2) // 佔用 01、02
    expect(await inv.acquire('1F', sid(2), 2, ['1F-01-03', '1F-01-02'])).toEqual({ r: 'SEAT_TAKEN', seat: '1F-01-02' })
    expect(Number(await redis.send('ZCARD', [K.free('1F')]))).toBe(8)
    expect(await redis.hget(K.studentQty, sid(2))).toBeNull()
  })

  test('release 放回座位並扣回張數', async () => {
    const r = await orderOk(sid(1), 2)
    await inv.release('1F', sid(1), 2, r.seats.map((label, i) => ({ label, score: 1001 + i })))
    expect(Number(await redis.send('ZCARD', [K.free('1F')]))).toBe(10)
    expect(await redis.hget(K.studentQty, sid(1))).toBeNull()
  })

  test('transfer 檢查新學號上限', async () => {
    await order(sid(1), 2)
    await order(sid(2), 3)
    expect(await inv.transfer(sid(1), sid(2), 2)).toEqual({ r: 'LIMIT_EXCEEDED', held: 3, max: 4 })
    expect(await inv.transfer(sid(1), sid(3), 2)).toEqual({ r: 'OK' })
    expect(await redis.hget(K.studentQty, sid(3))).toBe('2')
    expect(await redis.hget(K.studentQty, sid(1))).toBeNull()
  })
})

describe('同時大量下單', () => {
  test('不超賣、座位不重複、每人不超過 4 張', async () => {
    await setup(10, 30) // 300 個座位
    const requests = Array.from({ length: 3000 }, (_, i) => order(sid(i % 800), (i % 4) + 1))
    const results = await Promise.all(requests)

    const ok = results.filter((r) => r.r === 'OK')
    const seats = ok.flatMap((r) => r.seats)
    expect(new Set(seats).size).toBe(seats.length)
    expect(seats.length).toBeLessThanOrEqual(300)
    expect(new Set(ok.map((r) => r.serial)).size).toBe(ok.length)

    const left = Number(await redis.send('ZCARD', [K.free('1F')]))
    expect(left + seats.length).toBe(300)

    const qty: Record<string, string> = await redis.hgetall(K.studentQty)
    for (const v of Object.values(qty)) expect(Number(v)).toBeLessThanOrEqual(4)
    const sum = Object.values(qty).reduce((a, v) => a + Number(v), 0)
    expect(sum).toBe(seats.length)
  })
})
