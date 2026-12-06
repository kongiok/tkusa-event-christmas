// 用法：bun run admin:create <學號>   （執行後輸入密碼；學號已存在時會更新密碼）
import { sql } from '../src/db'
import { hashAdminPassword } from '../src/security/hash'

const studentId = process.argv[2]?.trim() ?? ''
if (!/^\d{9}$/.test(studentId)) {
  console.error('用法：bun run admin:create <9 位數學號>')
  process.exit(1)
}

const password = prompt('Password:')?.trim() ?? ''
if (password.length < 10) {
  console.error('密碼至少 10 個字元')
  process.exit(1)
}

const hash = await hashAdminPassword(studentId, password)
await sql`insert into admin_users (student_id, password_hash) values (${studentId}, ${hash})
          on conflict (student_id) do update set password_hash = excluded.password_hash`
console.log('saved admin', studentId)
await sql.close()
