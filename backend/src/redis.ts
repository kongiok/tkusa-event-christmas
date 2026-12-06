import { RedisClient } from 'bun'
import { config } from './config'

export const redis = new RedisClient(config.redisUrl)

const SCRIPT_NAMES = ['reserve', 'confirm', 'reclaim', 'acquire', 'release', 'transfer', 'ratelimit'] as const
export type ScriptName = (typeof SCRIPT_NAMES)[number]

const sources = new Map<ScriptName, string>()
const shas = new Map<ScriptName, string>()

async function load(name: ScriptName) {
  let src = sources.get(name)
  if (!src) {
    src = await Bun.file(new URL(`./lua/${name}.lua`, import.meta.url)).text()
    sources.set(name, src)
  }
  const sha: string = await redis.send('SCRIPT', ['LOAD', src])
  shas.set(name, sha)
  return sha
}

/** 以 EVALSHA 執行；Redis 重啟後腳本快取消失時自動重新載入 */
export async function runScript(name: ScriptName, keys: string[], args: (string | number)[]): Promise<unknown> {
  const sha = shas.get(name) ?? (await load(name))
  const payload = [String(keys.length), ...keys, ...args.map(String)]
  try {
    return await redis.send('EVALSHA', [sha, ...payload])
  } catch (err) {
    if (err instanceof Error && err.message.includes('NOSCRIPT')) {
      return redis.send('EVALSHA', [await load(name), ...payload])
    }
    throw err
  }
}

export async function runJsonScript<T>(name: ScriptName, keys: string[], args: (string | number)[]): Promise<T> {
  return JSON.parse(String(await runScript(name, keys, args))) as T
}
