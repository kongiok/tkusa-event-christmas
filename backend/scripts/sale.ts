// 用法：
//   bun run sale status
//   bun run sale open [--at 2026-12-10T12:00:00+08:00]   （指定時間：到時才真正開放）
//   bun run sale close
import { redis } from '../src/redis'
import { getSaleMeta, getStock, setSaleMeta } from '../src/sale/inventory'

const [command = 'status'] = process.argv.slice(2)
const atIndex = process.argv.indexOf('--at')

if (command === 'open') {
  const openAt = atIndex > 0 ? new Date(process.argv[atIndex + 1] ?? '').getTime() : Date.now()
  if (Number.isNaN(openAt)) {
    console.error('--at 時間格式錯誤')
    process.exit(1)
  }
  await setSaleMeta('open', openAt)
} else if (command === 'close') {
  await setSaleMeta('closed')
} else if (command !== 'status') {
  console.error('未知指令', command)
  process.exit(1)
}

const meta = await getSaleMeta()
console.log({
  ...meta,
  openAt: meta.openAt ? new Date(meta.openAt).toISOString() : null,
  floors: (await getStock()).floors,
})
redis.close()
