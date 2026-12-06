import { createHmac } from 'node:crypto'
import { readSecret } from '../config'
import { normalizeName } from '../names'

/**
 * 所有雜湊集中在這裡。兩把密鑰只存在伺服器環境（.env 或 Docker secret），不進資料庫，
 * 因此資料庫外洩時無法離線暴力破解密碼。密鑰遺失或更換後，既有的密碼與訂單查詢雜湊都會失效。
 */

function requireKey(name: string) {
  const value = readSecret(name)
  if (!value || value.length < 32) {
    throw new Error(`${name} 未設定或長度不足 32 字元（可用 openssl rand -base64 32 產生）`)
  }
  return value
}

const passwordPepper = requireKey('PASSWORD_PEPPER')
const lookupKey = requireKey('LOOKUP_HASH_KEY')

const hmac = (key: string, data: string) => createHmac('sha256', key).update(data).digest('hex')

// ---- 後台帳號：學號＋密碼 ----
// 先以密鑰做 HMAC，再交給 Argon2id（每筆帳號各自加隨機鹽）

const peppered = (studentId: string, password: string) => hmac(passwordPepper, `${studentId}:${password}`)

export function hashAdminPassword(studentId: string, password: string) {
  return Bun.password.hash(peppered(studentId, password), 'argon2id')
}

export function verifyAdminPassword(studentId: string, password: string, hash: string) {
  return Bun.password.verify(peppered(studentId, password), hash)
}

// ---- 訂單查詢：學號＋序號＋姓名 ----
// 結果固定，才能直接用唯一索引查詢；安全性來自密鑰，而非加鹽

export function orderLookupHash(studentId: string, serial: string, name: string) {
  return hmac(lookupKey, `${studentId}:${serial.toUpperCase()}:${normalizeName(name)}`)
}
