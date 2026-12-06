import { describe, expect, test } from 'bun:test'
import { formatSerial, generateSerial, isSerial, normalizeSerial } from '../src/serial'

describe('訂單序號', () => {
  test('產生 12 碼，且只用不易混淆的字元', () => {
    for (let i = 0; i < 200; i++) {
      const s = generateSerial()
      expect(s).toHaveLength(12)
      expect(s).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{12}$/)
      expect(isSerial(s)).toBe(true)
    }
  })

  test('連續產生的序號不重複', () => {
    const set = new Set(Array.from({ length: 5000 }, generateSerial))
    expect(set.size).toBe(5000)
  })

  test('輸入時的空白、連字號與小寫會被去除或轉換', () => {
    expect(normalizeSerial(' abcd-efgh jklm ')).toBe('ABCDEFGHJKLM')
    expect(isSerial(normalizeSerial('abcd-efgh-jklm'))).toBe(true)
  })

  test('拒絕舊格式、長度錯誤與易混淆字元', () => {
    expect(isSerial('1F-000001')).toBe(false)
    expect(isSerial('ABCDEFGHJKL')).toBe(false)
    expect(isSerial('ABCDEFGHJKLMN')).toBe(false)
    expect(isSerial('ABCDEFGHJKL0')).toBe(false)
    expect(isSerial('ABCDEFGHJKLO')).toBe(false)
    expect(isSerial('ABCDEFGHJKLI')).toBe(false)
  })

  test('顯示時每 4 碼加一個連字號', () => {
    expect(formatSerial('ABCDEFGHJKLM')).toBe('ABCD-EFGH-JKLM')
  })
})
