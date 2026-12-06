import { readFileSync } from 'node:fs'

const env = Bun.env

/** 讀取機密設定：優先讀 <NAME>_FILE 指向的檔案（Docker secret），其次讀環境變數 <NAME> */
export function readSecret(name: string): string | undefined {
  const file = env[`${name}_FILE`]
  if (file) return readFileSync(file, 'utf8').trim()
  return env[name]
}

export const config = {
  port: Number(env.PORT ?? 3000),
  databaseUrl: env.DATABASE_URL ?? 'postgres://tkusa:tkusa@localhost:5432/tkusa',
  redisUrl: env.REDIS_URL ?? 'redis://localhost:6379',
  production: env.NODE_ENV === 'production',
  trustProxy: env.TRUST_PROXY === '1',

  maxPerStudent: 4,
  /** 已在 Redis 扣座位、但超過此時間仍未寫入 Postgres 的訂單，會被回收 */
  pendingTimeoutMs: 30_000,
  idempotencyTtlSec: 600,
  /** 售完後在本機記住的時間，期間內同樓層請求直接回應額滿 */
  soldOutCacheMs: 1_000,
  stockCacheMs: 1_000,

  rateLimit: {
    windowSec: Number(env.RATE_LIMIT_WINDOW_SEC ?? 10),
    perIp: Number(env.RATE_LIMIT_IP ?? 60),
    perStudent: Number(env.RATE_LIMIT_STUDENT ?? 5),
    lookupPerIp: 20,
    lookupPerStudent: 10,
  },

  adminSessionTtlSec: 8 * 60 * 60,
}
