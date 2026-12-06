import type { Floor } from './seats'

/** {xmas} 是 hash tag：讓所有 Key 落在同一個 slot，改用 Cluster 時 Lua 才能照常執行 */
const P = 'sale:{xmas}'

export const K = {
  meta: `${P}:meta`,
  free: (floor: Floor) => `${P}:free:${floor}`,
  studentQty: `${P}:student_qty`,
  pending: `${P}:pending`,
  pendingData: `${P}:pending_data`,
  idem: (studentId: string, requestId: string) => `${P}:idem:${studentId}:${requestId}`,
  reaperLock: `${P}:reaper_lock`,
  rateLimit: (scope: string, id: string) => `rl:${scope}:${id}`,
  adminSession: (token: string) => `admin_sess:${token}`,
}
