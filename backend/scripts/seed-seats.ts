// 依 DEFAULT_LAYOUT 產生座位主表。已有任何票券時拒絕執行，避免覆蓋正式資料。
import { sql } from '../src/db'
import { DEFAULT_LAYOUT, FLOORS, seatLabel, seatScore } from '../src/sale/seats'

const [ticketCount]: { count: number }[] = await sql`select count(*)::int as count from tickets`
const count = ticketCount?.count ?? 0
if (count > 0) {
  console.error(`已有 ${count} 張票券，拒絕重建座位表`)
  process.exit(1)
}

const rows = FLOORS.flatMap((floor) => {
  const { rows: rowCount, cols } = DEFAULT_LAYOUT[floor]
  const out = []
  for (let row = 1; row <= rowCount; row++) {
    for (let col = 1; col <= cols; col++) {
      out.push({
        label: seatLabel(floor, row, col),
        floor,
        row_no: row,
        col_no: col,
        sort_score: seatScore(row, col),
      })
    }
  }
  return out
})

await sql.begin(async (tx) => {
  await tx`delete from seats`
  for (let i = 0; i < rows.length; i += 500) {
    await tx`insert into seats ${tx(rows.slice(i, i + 500))}`
  }
})

for (const floor of FLOORS) {
  console.log(floor, rows.filter((r) => r.floor === floor).length, 'seats')
}
await sql.close()
