import { config } from '../config'
import { redis, runJsonScript, runScript } from '../redis'
import { K } from './keys'
import { FLOORS, type Floor } from './seats'

export type ReserveResult =
  | { r: 'OK'; serial: string; seats: string[]; adjacent: boolean }
  | { r: 'REPLAY'; res: { r: 'OK'; serial: string; seats: string[]; adjacent: boolean } }
  | { r: 'NOT_OPEN' }
  | { r: 'LIMIT_EXCEEDED'; held: number; max: number }
  | { r: 'SOLD_OUT'; left: number }

export type AcquireResult =
  | { r: 'OK' }
  | { r: 'LIMIT_EXCEEDED'; held: number; max: number }
  | { r: 'SEAT_TAKEN'; seat: string }

export interface PendingOrder {
  serial: string
  studentId: string
  name: string
  floor: Floor
  seats: string[]
  scores: string[]
  idem: string
}

export interface SeatWithScore {
  label: string
  score: number
}

export function reserve(input: {
  studentId: string
  floor: Floor
  qty: number
  name: string
  serial: string
  requestId: string
}) {
  return runJsonScript<ReserveResult>(
    'reserve',
    [
      K.meta,
      K.free(input.floor),
      K.studentQty,
      K.pending,
      K.pendingData,
      K.idem(input.studentId, input.requestId),
    ],
    [input.studentId, input.floor, input.qty, input.name, Date.now(), config.idempotencyTtlSec, input.serial],
  )
}

export async function confirm(serial: string) {
  return (await runScript('confirm', [K.pending, K.pendingData], [serial])) === 1
}

export async function reclaim(serial: string, floor: Floor) {
  return (await runScript('reclaim', [K.pending, K.pendingData, K.studentQty, K.free(floor)], [serial])) === 1
}

export function acquire(floor: Floor, studentId: string, qtyDelta: number, labels: string[]) {
  return runJsonScript<AcquireResult>('acquire', [K.free(floor), K.studentQty, K.meta], [
    studentId,
    Math.max(qtyDelta, 0),
    ...labels,
  ])
}

export async function release(floor: Floor, studentId: string, qtyDelta: number, seats: SeatWithScore[]) {
  await runScript('release', [K.free(floor), K.studentQty], [
    studentId,
    Math.max(qtyDelta, 0),
    ...seats.flatMap((s) => [s.score, s.label]),
  ])
  if (seats.length > 0) soldOutUntil.delete(floor)
}

export function transfer(from: string, to: string, qty: number, force = false) {
  return runJsonScript<{ r: 'OK' } | { r: 'LIMIT_EXCEEDED'; held: number; max: number }>(
    'transfer',
    [K.studentQty, K.meta],
    [from, to, qty, force ? '1' : '0'],
  )
}

export async function freeSeats(floor: Floor): Promise<string[]> {
  return redis.send('ZRANGE', [K.free(floor), '0', '-1'])
}

// ---- 開賣狀態 ----

export const SALE_STATUSES = ['pending', 'open', 'closed'] as const
export type SaleStatus = (typeof SALE_STATUSES)[number]

export function isSaleStatus(value: unknown): value is SaleStatus {
  return SALE_STATUSES.includes(value as SaleStatus)
}

export async function getSaleMeta() {
  const [status, openAt] = await redis.hmget(K.meta, ['status', 'open_at'])
  return {
    status: isSaleStatus(status) ? status : 'pending',
    openAt: openAt ? Number(openAt) : null,
  } satisfies { status: SaleStatus; openAt: number | null }
}

export async function setSaleMeta(status: SaleStatus, openAt?: number | null) {
  const fields: string[] = ['status', status]
  if (openAt !== undefined) fields.push('open_at', String(openAt ?? 0))
  await redis.send('HSET', [K.meta, ...fields])
}

// ---- 本機售完旗標：售完後短時間內同樓層請求不必再問 Redis ----

const soldOutUntil = new Map<Floor, number>()

export function isSoldOutCached(floor: Floor) {
  const until = soldOutUntil.get(floor)
  return until !== undefined && until > Date.now()
}

export function markSoldOut(floor: Floor) {
  soldOutUntil.set(floor, Date.now() + config.soldOutCacheMs)
}

// ---- 剩餘票數（快取 1 秒） ----

let stockCache: { at: number; value: Awaited<ReturnType<typeof loadStock>> } | null = null

async function loadStock() {
  const [meta, totals, ...lefts] = await Promise.all([
    getSaleMeta(),
    redis.hmget(K.meta, FLOORS.map((f) => `total:${f}`)),
    ...FLOORS.map((f) => redis.send('ZCARD', [K.free(f)])),
  ])
  const floors = Object.fromEntries(
    FLOORS.map((f, i) => [f, { left: Number(lefts[i] ?? 0), total: Number(totals[i] ?? 0) }]),
  ) as Record<Floor, { left: number; total: number }>
  return { ...meta, floors }
}

export async function getStock() {
  if (stockCache && Date.now() - stockCache.at < config.stockCacheMs) return stockCache.value
  const value = await loadStock()
  stockCache = { at: Date.now(), value }
  return value
}
