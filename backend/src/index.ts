import { Hono } from 'hono'
import { config } from './config'
import { ApiError, errorBody } from './http'
import { adminRoutes } from './routes/admin'
import { publicRoutes } from './routes/public'
import { startReaper } from './sale/reaper'

const app = new Hono()

app.get('/health', (c) => c.json({ ok: true }))
app.route('/api', publicRoutes)
app.route('/api/admin', adminRoutes)

app.notFound((c) => c.json({ error: 'NOT_FOUND', message: '找不到此路徑' }, 404))

app.onError((err, c) => {
  if (err instanceof ApiError) return c.json(errorBody(err), err.status)
  console.error('[unhandled]', err)
  return c.json({ error: 'INTERNAL', message: '系統錯誤，請稍後再試' }, 500)
})

startReaper()

export default {
  port: config.port,
  fetch: app.fetch,
}
