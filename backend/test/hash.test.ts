import { describe, expect, test } from 'bun:test'

Bun.env.PASSWORD_PEPPER = 'test-pepper-0123456789abcdefghijklmnop'
Bun.env.LOOKUP_HASH_KEY = 'test-lookup-0123456789abcdefghijklmnop'

const { hashAdminPassword, verifyAdminPassword, orderLookupHash } = await import('../src/security/hash')
const { normalizeName } = await import('../src/names')

describe('後台密碼：學號＋密碼', () => {
  test('同樣的學號與密碼才會通過', async () => {
    const hash = await hashAdminPassword('412345678', 'correct-horse-battery')
    expect(await verifyAdminPassword('412345678', 'correct-horse-battery', hash)).toBe(true)
    expect(await verifyAdminPassword('412345678', 'wrong-password-123', hash)).toBe(false)
    expect(await verifyAdminPassword('412345679', 'correct-horse-battery', hash)).toBe(false)
  })

  test('雜湊看不出密碼，且每次加不同的鹽', async () => {
    const a = await hashAdminPassword('412345678', 'correct-horse-battery')
    const b = await hashAdminPassword('412345678', 'correct-horse-battery')
    expect(a).toStartWith('$argon2id$')
    expect(a).not.toContain('correct-horse-battery')
    expect(a).not.toBe(b)
  })
})

describe('訂單查詢：序號＋學號＋姓名', () => {
  test('結果固定，任一項不同就不同', () => {
    const h = orderLookupHash('412345678', '1F-000001', '王小明')
    expect(orderLookupHash('412345678', '1F-000001', '王小明')).toBe(h)
    expect(orderLookupHash('412345679', '1F-000001', '王小明')).not.toBe(h)
    expect(orderLookupHash('412345678', '1F-000002', '王小明')).not.toBe(h)
    expect(orderLookupHash('412345678', '1F-000001', '王大明')).not.toBe(h)
    expect(h).toMatch(/^[0-9a-f]{64}$/)
  })

  test('姓名的空白、全形半形與大小寫不影響比對', () => {
    const h = orderLookupHash('412345678', '1F-000001', 'John Smith')
    expect(orderLookupHash('412345678', '1F-000001', ' JohnSmith ')).toBe(h)
    expect(orderLookupHash('412345678', '1F-000001', 'ＪＯＨＮ　SMITH')).toBe(h)
    expect(orderLookupHash('412345678', '1f-000001', 'John Smith')).toBe(orderLookupHash('412345678', '1F-000001', 'John Smith'))
  })
})

describe('normalizeName', () => {
  test('去除所有空白、全形轉半形、小寫', () => {
    expect(normalizeName('  王 小　明 ')).toBe('王小明')
    expect(normalizeName('ＡＢＣ')).toBe('abc')
  })
})
