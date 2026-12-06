import { Hono } from 'hono'
import { login, logout, requireAdmin, type AdminEnv } from '../admin/auth'
import { ApiError, clientIp, parseName, parseStudentId, parseTicketCredentials, rateLimit, readJson } from '../http'
import {
  cancelOrder,
  changeSeats,
  checkIn,
  claimTicket,
  getAuditLogs,
  getOrder,
  isOrderState,
  listOrders,
  findOrdersForAdmin,
  revokeCheckIn,
  revokeClaim,
  updateOrder,
  verifyTicket,
} from '../orders/service'
import { freeSeats, getSaleMeta, getStock, isSaleStatus, setSaleMeta } from '../sale/inventory'
import { isFloor } from '../sale/seats'

export const adminRoutes = new Hono<AdminEnv>()

adminRoutes.post('/login', async (c) => {
  await rateLimit('admin_login', clientIp(c), 10, 60)
  const body = await readJson(c)
  const studentId = parseStudentId(body.studentId)
  if (typeof body.password !== 'string' || !body.password) throw new ApiError(400, 'INVALID_BODY', '請輸入密碼')
  await rateLimit('admin_login_sid', studentId, 10, 60)
  return c.json(await login(c, studentId, body.password))
})

adminRoutes.post('/logout', async (c) => {
  await logout(c)
  return c.body(null, 204)
})

adminRoutes.use('*', requireAdmin)

const orderId = (raw: string) => {
  const id = Number(raw)
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, 'INVALID_ID', '訂單編號錯誤')
  return id
}

adminRoutes.get('/me', (c) => c.json(c.get('admin')))

adminRoutes.get('/orders', async (c) => {
  const page = Math.max(Number(c.req.query('page') ?? 1) || 1, 1)
  const pageSize = Math.min(Math.max(Number(c.req.query('pageSize') ?? 50) || 50, 1), 200)
  const state = c.req.query('state')
  const floor = c.req.query('floor')
  return c.json(
    await listOrders({
      q: c.req.query('q'),
      state: isOrderState(state) ? state : undefined,
      floor: isFloor(floor) ? floor : undefined,
      page,
      pageSize,
    }),
  )
})

adminRoutes.get('/orders/:id', async (c) => c.json(await getOrder(orderId(c.req.param('id')))))

adminRoutes.get('/orders/:id/audit-logs', async (c) => c.json(await getAuditLogs(orderId(c.req.param('id')))))

adminRoutes.patch('/orders/:id', async (c) => {
  const body = await readJson(c)
  const patch = {
    name: body.name === undefined ? undefined : parseName(body.name),
    studentId: body.studentId === undefined ? undefined : parseStudentId(body.studentId),
  }
  return c.json(await updateOrder(orderId(c.req.param('id')), patch, c.get('admin').id))
})

adminRoutes.put('/orders/:id/seats', async (c) => {
  const body = await readJson(c)
  if (!Array.isArray(body.seats) || !body.seats.every((s) => typeof s === 'string')) {
    throw new ApiError(400, 'INVALID_SEAT', '請提供座位清單')
  }
  return c.json(await changeSeats(orderId(c.req.param('id')), body.seats, c.get('admin').id))
})

adminRoutes.delete('/orders/:id', async (c) => c.json(await cancelOrder(orderId(c.req.param('id')), c.get('admin').id)))

adminRoutes.post('/orders/:id/claim', async (c) =>
  c.json(await claimTicket(orderId(c.req.param('id')), c.get('admin').id)),
)

adminRoutes.post('/orders/:id/check-in', async (c) =>
  c.json(await checkIn(orderId(c.req.param('id')), c.get('admin').id)),
)

adminRoutes.delete('/orders/:id/claim', async (c) =>
  c.json(await revokeClaim(orderId(c.req.param('id')), c.get('admin').id)),
)

adminRoutes.delete('/orders/:id/check-in', async (c) =>
  c.json(await revokeCheckIn(orderId(c.req.param('id')), c.get('admin').id)),
)

/** 核對 QR Code（或手動輸入）的序號＋學號＋姓名 */
adminRoutes.post('/tickets/verify', async (c) => {
  const { serial, studentId, name } = parseTicketCredentials(await readJson(c))
  return c.json(await verifyTicket(serial, studentId, name))
})

/** 後台查序號：依學號＋姓名找出該使用者的所有訂單 */
adminRoutes.get('/serial-lookup', async (c) => {
  const studentId = parseStudentId(c.req.query('studentId'))
  const name = parseName(c.req.query('name'))
  return c.json({ items: await findOrdersForAdmin(studentId, name) })
})

adminRoutes.get('/seats/free', async (c) => {
  const floor = c.req.query('floor')
  if (!isFloor(floor)) throw new ApiError(400, 'INVALID_FLOOR', '請指定樓層')
  return c.json({ floor, seats: await freeSeats(floor) })
})

adminRoutes.get('/sale', async (c) => c.json(await getStock()))

adminRoutes.put('/sale', async (c) => {
  const body = await readJson(c)
  const { status } = body
  if (!isSaleStatus(status)) throw new ApiError(400, 'INVALID_STATUS', '狀態錯誤')
  let openAt: number | null | undefined
  if (body.openAt === null) openAt = null
  else if (body.openAt !== undefined) {
    openAt = new Date(String(body.openAt)).getTime()
    if (Number.isNaN(openAt)) throw new ApiError(400, 'INVALID_TIME', '開賣時間格式錯誤')
  }
  await setSaleMeta(status, openAt)
  return c.json(await getSaleMeta())
})
