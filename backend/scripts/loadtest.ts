// 簡易壓力測試：同時送出大量下單請求，統計結果與延遲。
// 用法：bun run scripts/loadtest.ts [請求數=5000] [樓層=2F] [學號數=3000]
// 注意：伺服器需以足夠寬鬆的 RATE_LIMIT_IP / RATE_LIMIT_STUDENT 啟動，否則多數請求會被限流。
const total = Number(process.argv[2] ?? 5000)
const floor = process.argv[3] ?? '2F'
const students = Number(process.argv[4] ?? 3000)
const base = Bun.env.API_URL ?? 'http://localhost:3000'

const counts: Record<string, number> = {}
const latencies: number[] = []
const started = performance.now()

await Promise.all(
  Array.from({ length: total }, async (_, i) => {
    const t = performance.now()
    const res = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        studentId: String(500000000 + (i % students)),
        name: `壓測${i}`,
        floor,
        qty: (i % 4) + 1,
      }),
    }).catch(() => null)
    latencies.push(performance.now() - t)
    const body: { error?: string } | null = res && res.status !== 201 ? await res.json() : null
    const key = !res ? 'NETWORK' : res.status === 201 ? 'OK' : (body?.error ?? `HTTP_${res.status}`)
    counts[key] = (counts[key] ?? 0) + 1
  }),
)

latencies.sort((a, b) => a - b)
const pct = (p: number) => latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))]!.toFixed(1)
console.log({ total, seconds: ((performance.now() - started) / 1000).toFixed(2), counts })
console.log(`latency ms  p50 ${pct(0.5)}  p95 ${pct(0.95)}  p99 ${pct(0.99)}  max ${pct(1)}`)
