import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { config } from '../config'
import { sql } from '../db'
import { ApiError } from '../http'
import { redis } from '../redis'
import { K } from '../sale/keys'
import { hashAdminPassword, verifyAdminPassword } from '../security/hash'

const COOKIE = 'tkusa_admin'

export interface AdminSession {
  id: number
  studentId: string
}

export type AdminEnv = { Variables: { admin: AdminSession } }

// 帳號不存在時也跑一次雜湊比對，避免從回應時間猜出帳號是否存在
const DUMMY_HASH = await hashAdminPassword('000000000', crypto.randomUUID())

export async function login(c: Context, studentId: string, password: string) {
  const rows: { id: number; student_id: string; password_hash: string }[] =
    await sql`select id, student_id, password_hash from admin_users where student_id = ${studentId}`
  const user = rows[0]
  const ok = await verifyAdminPassword(studentId, password, user?.password_hash ?? DUMMY_HASH)
  if (!user || !ok) throw new ApiError(401, 'INVALID_CREDENTIALS', '學號或密碼錯誤')

  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
  const session: AdminSession = { id: user.id, studentId: user.student_id }
  await redis.set(K.adminSession(token), JSON.stringify(session), 'EX', config.adminSessionTtlSec)
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    secure: config.production,
    sameSite: 'Strict',
    path: '/api/admin',
    maxAge: config.adminSessionTtlSec,
  })
  return session
}

export async function logout(c: Context) {
  const token = getCookie(c, COOKIE)
  if (token) await redis.del(K.adminSession(token))
  deleteCookie(c, COOKIE, { path: '/api/admin' })
}

export const requireAdmin: MiddlewareHandler<AdminEnv> = async (c, next) => {
  const token = getCookie(c, COOKIE)
  const raw = token ? await redis.get(K.adminSession(token)) : null
  const session: Partial<AdminSession> | null = raw ? JSON.parse(raw) : null
  // 舊版以帳號名稱登入的 session 沒有 studentId，一律要求重新登入
  if (typeof session?.id !== 'number' || typeof session.studentId !== 'string') {
    throw new ApiError(401, 'UNAUTHORIZED', '請先登入')
  }
  c.set('admin', { id: session.id, studentId: session.studentId })
  await next()
}
