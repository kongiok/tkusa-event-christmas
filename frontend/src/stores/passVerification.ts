import { ref } from 'vue'
import { defineStore } from 'pinia'

const SESSION_KEY = 'tkusa.pass.verified'

/**
 * QRCode 授权码的访问核对状态（简单版防伪）。
 * 用户在 /pass 查询页核对通过后，passId 被标记为 verified，
 * 路由守卫才放行 /pass/:passId。
 *
 * TODO: 正式版改为后端签发的一次性 token（/pass/:passId?t=xxx），
 *       避免仅靠前端 sessionStorage 判断。
 */
export const usePassVerificationStore = defineStore('passVerification', () => {
  const verifiedIds = ref<string[]>(load())

  function load(): string[] {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? '[]')
    } catch {
      return []
    }
  }

  function persist() {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(verifiedIds.value))
  }

  function markVerified(passId: string) {
    if (!verifiedIds.value.includes(passId)) {
      verifiedIds.value.push(passId)
      persist()
    }
  }

  function isVerified(passId: string): boolean {
    return verifiedIds.value.includes(passId)
  }

  return { markVerified, isVerified }
})
