import { Hono } from 'hono'
import { config } from '../config'
import {
  ApiError,
  clientIp,
  parseName,
  parseQty,
  parseStudentId,
  parseTicketCredentials,
  rateLimit,
  readJson,
} from '../http'
import { lookupOrder, placeOrder } from '../orders/service'
import { getStock } from '../sale/inventory'
import { isFloor } from '../sale/seats'

export const publicRoutes = new Hono()

publicRoutes.get('/stock', async (c) => {
  c.header('Cache-Control', 'public, max-age=1')
  return c.json(await getStock())
})

publicRoutes.post('/orders', async (c) => {
  const ip = clientIp(c)
  await rateLimit('ip', ip, config.rateLimit.perIp)

  const body = await readJson(c)
  const studentId = parseStudentId(body.studentId)
  const name = parseName(body.name)
  const qty = parseQty(body.qty)
  if (!isFloor(body.floor)) throw new ApiError(400, 'INVALID_FLOOR', '請選擇樓層')
  const requestId =
    typeof body.requestId === 'string' && /^[\w-]{8,64}$/.test(body.requestId) ? body.requestId : undefined

  await rateLimit('sid', studentId, config.rateLimit.perStudent)

  const { order, adjacent } = await placeOrder({ studentId, name, floor: body.floor, qty, requestId })
  return c.json({ ...order, adjacent }, 201)
})

publicRoutes.post('/pass/lookup', async (c) => {
  await rateLimit('lookup', clientIp(c), config.rateLimit.lookupPerIp, 60)
  const { serial, studentId, name } = parseTicketCredentials(await readJson(c))
  // 同一學號也限制次數，避免換 IP 逐一嘗試
  await rateLimit('lookup_sid', studentId, config.rateLimit.lookupPerStudent, 60)
  return c.json(await lookupOrder(serial, studentId, name))
})
