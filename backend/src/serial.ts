/**
 * 訂單序號：12 碼英文字母與數字，例如 ABCD-EFGH-JKLM（顯示時分三段，儲存與比對時不含連字號）。
 * 字元排除 0、O、1、I 這類容易混淆的字，方便現場念出與手動輸入。
 * 32 個字元、12 碼，約 60 bit 亂數，不需要計數器，也無法從序號推測訂單數量。
 */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const LENGTH = 12

export function generateSerial() {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH))
  // 字母表長度 32 可整除 256，取餘數不會造成偏差
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

/** 使用者輸入的序號：去除空白與連字號、轉大寫 */
export function normalizeSerial(value: string) {
  return value.replace(/[\s-]/g, '').toUpperCase()
}

export function isSerial(value: string) {
  return new RegExp(`^[${ALPHABET}]{${LENGTH}}$`).test(value)
}

/** 顯示用：ABCDEFGHJKLM → ABCD-EFGH-JKLM */
export function formatSerial(serial: string) {
  return serial.replace(/(.{4})(?=.)/g, '$1-')
}
