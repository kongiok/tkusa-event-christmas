import type { Context } from 'hono'
import { getConnInfo } from 'hono/bun'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { config } from './config'
import { runScript } from './redis'
import { K } from './sale/keys'
import { normalizeName } from './names'
import { isSerial, normalizeSerial } from './serial'

export class ApiError extends Error {
  override name = 'ApiError'
  readonly status: ContentfulStatusCode
  readonly code: string
  readonly extra: Record<string, unknown>

  constructor(status: ContentfulStatusCode, code: string, message: string, extra: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.extra = extra
  }
}

export function errorBody(err: ApiError) {
  return { error: err.code, message: err.message, ...err.extra }
}

export async function readJson(c: Context): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json()
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch {}
  throw new ApiError(400, 'INVALID_BODY', '請求內容格式錯誤')
}

export function clientIp(c: Context) {
  if (config.trustProxy) {
    const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    if (forwarded) return forwarded
  }
  return getConnInfo(c).remote.address ?? 'unknown'
}

export async function rateLimit(scope: string, id: string, limit: number, windowSec = config.rateLimit.windowSec) {
  const n = Number(await runScript('ratelimit', [K.rateLimit(scope, id)], [windowSec]))
  if (n > limit) throw new ApiError(429, 'RATE_LIMITED', '請求過於頻繁，請稍後再試')
}

// ---- 輸入驗證 ----

export function parseStudentId(value: unknown) {
  const v = typeof value === 'string' ? value.trim() : ''
  if (!/^\d{9}$/.test(v)) throw new ApiError(400, 'INVALID_STUDENT_ID', '請輸入 9 位數學號')
  return v
}

/** 回傳去除前後空白的姓名（顯示用）；比對時請再用 normalizeName */
export function parseName(value: unknown) {
  const v = typeof value === 'string' ? value.trim() : ''
  if (normalizeName(v).length < 1 || v.length > 30) throw new ApiError(400, 'INVALID_NAME', '請輸入姓名（30 字以內）')
  return v
}

/** 訂單序號：12 碼，允許輸入時帶有空白或連字號 */
export function parseSerial(value: unknown) {
  const v = typeof value === 'string' ? normalizeSerial(value) : ''
  if (!isSerial(v)) throw new ApiError(400, 'INVALID_SERIAL', '序號格式錯誤（12 碼英文字母與數字）')
  return v
}

/** 序號＋學號＋姓名 */
export function parseTicketCredentials(body: Record<string, unknown>) {
  return {
    serial: parseSerial(body.serial),
    studentId: parseStudentId(body.studentId),
    name: parseName(body.name),
  }
}

export function parseQty(value: unknown) {
  const v = Number(value)
  if (!Number.isInteger(v) || v < 1 || v > config.maxPerStudent) {
    throw new ApiError(400, 'INVALID_QTY', `張數須為 1 到 ${config.maxPerStudent} 張`)
  }
  return v
}


