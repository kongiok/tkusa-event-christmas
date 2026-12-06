/**
 * 姓名比對前的統一格式：NFKC（全形轉半形）、去除所有空白、小寫。
 * 下單、查詢、後台找序號、雜湊都必須用同一個函式，否則同一個人會比對失敗。
 */
export function normalizeName(value: string) {
  return value.normalize('NFKC').replace(/\s+/g, '').toLowerCase()
}
