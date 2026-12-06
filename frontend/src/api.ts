export type Floor = '1F' | '2F'
export type OrderStatus = 'active' | 'cancelled'
/** 後台篩選：未領票、已領票（未入場）、已入場、已取消 */
export type OrderState = 'unclaimed' | 'claimed' | 'checked_in' | 'cancelled'

export interface Seat {
  label: string
  floor: Floor | null
  row: number | null
  col: number | null
}

/** 訂單資料 */
export interface Order {
  serial: string
  studentId: string
  name: string
  floor: Floor
  status: OrderStatus
  qty: number
  seats: Seat[]
  claimedAt: string | null
  checkedInAt: string | null
}

export interface PlacedOrder extends Order {
  adjacent: boolean
}

export interface AdminOrder extends Order {
  id: number
  createdAt: string
  updatedAt: string
  /** 從舊系統匯入時的原票號 */
  legacyPassId: string | null
}

/** 後台操作紀錄 */
export interface AuditLog {
  id: number
  action: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  created_at: string
  admin_student_id: string | null
}

/** 序號＋學號＋姓名，用於查詢與 QR Code */
export interface TicketCredentials {
  serial: string
  studentId: string
  name: string
}

const QR_PREFIX = 'TKUSA2'

/** QR Code 內容：TKUSA2:序號:學號:姓名（姓名經 URL 編碼，避免含有冒號） */
export function encodeTicketQr({ serial, studentId, name }: TicketCredentials) {
  return [QR_PREFIX, serial, studentId, encodeURIComponent(name)].join(':')
}

export function decodeTicketQr(text: string): TicketCredentials | null {
  const [prefix, serial, studentId, encodedName, ...rest] = text.trim().split(':')
  if (prefix !== QR_PREFIX || rest.length > 0 || !serial || !studentId || !encodedName) return null
  try {
    return { serial, studentId, name: decodeURIComponent(encodedName) }
  } catch {
    return null
  }
}

export interface Stock {
  status: 'pending' | 'open' | 'closed'
  openAt: number | null
  floors: Record<Floor, { left: number; total: number }>
}

export interface AdminSession {
  id: number
  studentId: string
}

export interface OrderPage {
  items: AdminOrder[]
  total: number
  page: number
  pageSize: number
}

export class ApiError extends Error {
  override name = 'ApiError'
  readonly status: number
  readonly code: string
  readonly extra: Record<string, unknown>

  constructor(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.extra = extra
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError(0, 'NETWORK', '無法連線到伺服器，請檢查網路後再試')
  }

  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const { error, message, ...extra } = (data ?? {}) as Record<string, unknown>
    throw new ApiError(
      res.status,
      typeof error === 'string' ? error : 'UNKNOWN',
      typeof message === 'string' ? message : '系統錯誤，請稍後再試',
      extra,
    )
  }
  return data as T
}

/** 訂單序號：12 碼英文字母與數字（排除 0、O、1、I），與後端規則相同 */
const SERIAL_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{12}$/

/** 使用者輸入的序號：去除空白與連字號、轉大寫 */
export function normalizeSerial(value: string) {
  return value.replace(/[\s-]/g, '').toUpperCase()
}

export function isSerial(value: string) {
  return SERIAL_PATTERN.test(value)
}

/** 顯示用：ABCDEFGHJKLM → ABCD-EFGH-JKLM */
export function formatSerial(serial: string) {
  return serial.replace(/(.{4})(?=.)/g, '$1-')
}

/** 輸入框用：邊打邊加連字號，最多 12 碼 */
export function formatSerialInput(raw: string) {
  return formatSerial(normalizeSerial(raw).slice(0, 12))
}

/** 1F-03-12 → 3 排 12 號 */
export function formatSeat(label: string, separator = ' ') {
  const m = /^\dF-(?<row>\d+)-(?<col>\d+)$/.exec(label)
  if (!m?.groups) return label
  return [`${Number(m.groups.row)}`, '排', `${Number(m.groups.col)}`, '號'].join(separator)
}

/** 產生下單用的 requestId；非 HTTPS 環境沒有 crypto.randomUUID */
export function newRequestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

export const api = {
  stock: () => request<Stock>('GET', '/stock'),
  placeOrder: (input: { studentId: string; name: string; floor: Floor; qty: number; requestId: string }) =>
    request<PlacedOrder>('POST', '/orders', input),
  lookup: (credentials: TicketCredentials) => request<Order>('POST', '/pass/lookup', credentials),

  admin: {
    login: (studentId: string, password: string) =>
      request<AdminSession>('POST', '/admin/login', { studentId, password }),
    logout: () => request<void>('POST', '/admin/logout'),
    me: () => request<AdminSession>('GET', '/admin/me'),
    orders: (params: { q?: string; state?: OrderState; page?: number; pageSize?: number }) => {
      const query = new URLSearchParams()
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== '') query.set(key, String(value))
      }
      return request<OrderPage>('GET', `/admin/orders?${query}`)
    },
    verifyTicket: (credentials: TicketCredentials) =>
      request<AdminOrder>('POST', '/admin/tickets/verify', credentials),
    /** 依學號＋姓名找出該使用者的所有訂單（含已取消） */
    serialLookup: (studentId: string, name: string) => {
      const query = new URLSearchParams({ studentId, name })
      return request<{ items: AdminOrder[] }>('GET', `/admin/serial-lookup?${query}`)
    },
    claim: (id: number) => request<AdminOrder>('POST', `/admin/orders/${id}/claim`),
    checkIn: (id: number) => request<AdminOrder>('POST', `/admin/orders/${id}/check-in`),
    revokeClaim: (id: number) => request<AdminOrder>('DELETE', `/admin/orders/${id}/claim`),
    revokeCheckIn: (id: number) => request<AdminOrder>('DELETE', `/admin/orders/${id}/check-in`),
    /** 修改訂購人姓名（後端會一併重算查詢用雜湊） */
    rename: (id: number, name: string) => request<AdminOrder>('PATCH', `/admin/orders/${id}`, { name }),
    auditLogs: (id: number) => request<AuditLog[]>('GET', `/admin/orders/${id}/audit-logs`),
    /** 以完整的座位清單取代原本的座位（刪除或新增單一座位都用這支） */
    setSeats: (id: number, seats: string[]) =>
      request<AdminOrder>('PUT', `/admin/orders/${id}/seats`, { seats }),
    cancel: (id: number) => request<AdminOrder>('DELETE', `/admin/orders/${id}`),
    freeSeats: (floor: Floor) => request<{ floor: Floor; seats: string[] }>('GET', `/admin/seats/free?floor=${floor}`),
  },
}
