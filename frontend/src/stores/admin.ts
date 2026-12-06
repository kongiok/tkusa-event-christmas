import { ref } from 'vue'
import { defineStore } from 'pinia'
import { api, type AdminSession } from '@/api'

/**
 * Admin 登录状态。登入憑證是後端發的 HttpOnly cookie，前端只記錄目前登入的帳號；
 * 重新整理頁面時以 GET /api/admin/me 向後端確認。
 */
export const useAdminStore = defineStore('admin', () => {
  const session = ref<AdminSession | null>(null)
  const isAuthenticated = ref(false)
  let checked = false

  async function ensureSession() {
    if (checked) return isAuthenticated.value
    try {
      session.value = await api.admin.me()
      isAuthenticated.value = true
    } catch {
      session.value = null
      isAuthenticated.value = false
    }
    checked = true
    return isAuthenticated.value
  }

  /** 失敗時拋出 ApiError（帳密錯誤、登入次數過多等） */
  async function login(studentId: string, password: string) {
    session.value = await api.admin.login(studentId, password)
    isAuthenticated.value = true
    checked = true
  }

  async function logout() {
    await api.admin.logout().catch(() => {})
    markLoggedOut()
  }

  /** 後端回 401（登入逾時）時呼叫 */
  function markLoggedOut() {
    session.value = null
    isAuthenticated.value = false
    checked = true
  }

  return { session, isAuthenticated, ensureSession, login, logout, markLoggedOut }
})
