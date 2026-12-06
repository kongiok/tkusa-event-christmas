// k6 尖峰壓力測試：模擬開賣瞬間大量使用者「刷剩餘票數 → 下單」。
//
// 用法（詳見 backend/README.md「壓力測試」）：
//   k6 run loadtest/spike.k6.js
//   k6 run -e PEAK=3000 -e FLOOR=1F loadtest/spike.k6.js
//
// 可調整的環境變數：
//   API_URL     後端位址，預設 http://localhost:3000（經過 nginx 測時改成前端網址）
//   FLOOR       搶哪一層，1F / 2F，預設 2F
//   PEAK        尖峰每秒下單人數，預設 1000
//   RAMP        幾秒內爬升到尖峰，預設 5
//   HOLD        尖峰維持幾秒，預設 20
//   STUDENTS    不同學號的數量，預設 = 不重複（每人一個學號）；設小一點可測每人 4 張上限
//   POLLERS     同時刷剩餘票數的人數，預設 500
//   ID_BASE     壓測學號起點，預設 500000000（避免和真實學號重疊）
//
// 伺服器必須放寬限流，否則請求幾乎都會被擋：
//   RATE_LIMIT_IP=10000000 RATE_LIMIT_STUDENT=1000 bun run dev

import http from 'k6/http'
import exec from 'k6/execution'
import { check, sleep } from 'k6'
import { Counter, Rate, Trend } from 'k6/metrics'

const BASE = __ENV.API_URL || 'http://localhost:3000'
const FLOOR = __ENV.FLOOR || '2F'
const PEAK = Number(__ENV.PEAK || 1000)
const RAMP = Number(__ENV.RAMP || 5)
const HOLD = Number(__ENV.HOLD || 20)
const STUDENTS = Number(__ENV.STUDENTS || 0)
const POLLERS = Number(__ENV.POLLERS || 500)
const ID_BASE = Number(__ENV.ID_BASE || 500000000)

// 409（售完、超過上限）是正常的商業結果，不算 HTTP 失敗
http.setResponseCallback(http.expectedStatuses(200, 201, 409))

/** 每種下單結果的次數：OK、SOLD_OUT、LIMIT_EXCEEDED、RETRY、RATE_LIMITED… */
const orderResults = new Counter('order_results')
/** 成功賣出的張數，用來和庫存減少的數量比對，檢查有沒有超賣 */
const ticketsSold = new Counter('tickets_sold')
/** 非預期錯誤（5xx、網路錯誤、429、400）的比例 */
const unexpected = new Rate('order_unexpected')
const orderLatency = new Trend('order_latency', true)
const stockLatency = new Trend('stock_latency', true)

export const options = {
  scenarios: {
    // 開賣瞬間湧入的下單人潮：每秒到達人數從 0 爬升到 PEAK
    buyers: {
      executor: 'ramping-arrival-rate',
      exec: 'buyer',
      startRate: 0,
      timeUnit: '1s',
      preAllocatedVUs: Math.min(PEAK * 2, 5000),
      maxVUs: Math.max(PEAK * 4, 100),
      stages: [
        { duration: `${RAMP}s`, target: PEAK },
        { duration: `${HOLD}s`, target: PEAK },
        { duration: '5s', target: 0 },
      ],
    },
    // 一直按重新整理看剩餘票數的人
    pollers: {
      executor: 'constant-vus',
      exec: 'poller',
      vus: POLLERS,
      duration: `${RAMP + HOLD + 5}s`,
    },
  },
  thresholds: {
    order_latency: ['p(95)<1000', 'p(99)<2000'],
    stock_latency: ['p(95)<300'],
    order_unexpected: ['rate<0.01'],
    http_req_failed: ['rate<0.01'],
    // 以下門檻一定會通過，只是為了讓總結分別列出每種結果的次數
    ...Object.fromEntries(
      ['OK', 'SOLD_OUT', 'LIMIT_EXCEEDED', 'RATE_LIMITED', 'RETRY', 'NETWORK'].map((r) => [
        `order_results{result:${r}}`,
        ['count>=0'],
      ]),
    ),
  },
  summaryTrendStats: ['avg', 'p(50)', 'p(95)', 'p(99)', 'max'],
}

function getStock() {
  const res = http.get(`${BASE}/api/stock`, { tags: { name: 'GET /api/stock' } })
  stockLatency.add(res.timings.duration)
  check(res, { 'stock 200': (r) => r.status === 200 })
  return res
}

function leftOf(stockRes) {
  try {
    return stockRes.json().floors[FLOOR].left
  } catch {
    return null
  }
}

export function setup() {
  const res = getStock()
  if (res.status !== 200) exec.test.abort(`無法取得 ${BASE}/api/stock（HTTP ${res.status}），後端有啟動嗎？`)
  const stock = res.json()
  if (stock.status !== 'open') exec.test.abort(`目前不是開賣狀態（${stock.status}），請先執行 bun run sale open`)
  const left = stock.floors[FLOOR].left
  console.log(`開始前 ${FLOOR} 剩餘 ${left} 張`)
  return { leftBefore: left }
}

export function buyer() {
  // 進頁面先看一次剩餘票數，再送出訂單
  getStock()
  sleep(Math.random() * 0.5)

  const n = exec.scenario.iterationInTest
  const studentId = String(ID_BASE + (STUDENTS > 0 ? n % STUDENTS : n))
  const qty = (n % 4) + 1
  const res = http.post(
    `${BASE}/api/orders`,
    JSON.stringify({
      studentId,
      name: `壓測${n}`,
      floor: FLOOR,
      qty,
      requestId: `k6-${exec.vu.idInTest}-${n}-${Date.now()}`,
    }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'POST /api/orders' } },
  )
  orderLatency.add(res.timings.duration)

  let result
  if (res.status === 0) result = 'NETWORK'
  else if (res.status === 201) result = 'OK'
  else {
    try {
      result = res.json().error || `HTTP_${res.status}`
    } catch {
      result = `HTTP_${res.status}`
    }
  }
  orderResults.add(1, { result })
  unexpected.add(res.status !== 201 && res.status !== 409)

  if (res.status === 201) {
    const sold = res.json().qty
    ticketsSold.add(sold)
    check(res, { '張數與要求相符': () => sold === qty })
  }
}

export function poller() {
  getStock()
  sleep(1 + Math.random())
}

export function teardown(data) {
  const left = leftOf(getStock())
  if (left === null) return
  console.log(
    `結束後 ${FLOOR} 剩餘 ${left} 張，庫存減少 ${data.leftBefore - left} 張。` +
      `\n→ 請對照下方 tickets_sold 的數字，兩者必須相同；之後停售並執行 bun run reconcile 再核對一次。`,
  )
  if (left < 0) console.error('剩餘張數為負數：發生超賣！')
}
