export const FLOORS = ['1F', '2F'] as const
export type Floor = (typeof FLOORS)[number]

export function isFloor(value: unknown): value is Floor {
  return typeof value === 'string' && (FLOORS as readonly string[]).includes(value)
}

/**
 * 尚無實際座位圖，暫定每層為整齊的矩形：
 * 1F 30 排 × 50 位 = 1500、2F 10 排 × 30 位 = 300。
 * 拿到座位圖後改寫 seats 資料表即可，其餘程式不需變動。
 */
export const DEFAULT_LAYOUT: Record<Floor, { rows: number; cols: number }> = {
  '1F': { rows: 30, cols: 50 },
  '2F': { rows: 10, cols: 30 },
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 例如 1F-03-12 = 一樓第 3 排 12 號 */
export function seatLabel(floor: Floor, row: number, col: number) {
  return `${floor}-${pad(row)}-${pad(col)}`
}

/**
 * 分數連續 = 同一排且相鄰；排與排之間差 1000，不會被當成相鄰。
 * 分數越小越先賣出，所以從第一排開始。
 * 之後若有走道，讓走道後的座號分數多跳一號即可。
 */
export function seatScore(row: number, col: number) {
  return row * 1000 + col
}

export function parseSeatLabel(label: string): { floor: Floor; row: number; col: number } | null {
  const m = /^(?<floor>1F|2F)-(?<row>\d{2,})-(?<col>\d{2,})$/.exec(label)
  const floor = m?.groups?.floor
  if (!isFloor(floor)) return null
  return { floor, row: Number(m?.groups?.row), col: Number(m?.groups?.col) }
}

export function describeSeat(label: string) {
  const p = parseSeatLabel(label)
  if (!p) return { label, floor: null, row: null, col: null }
  return { label, ...p }
}
