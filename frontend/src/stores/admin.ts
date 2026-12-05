import { ref } from 'vue'
import { defineStore } from 'pinia'

const SESSION_KEY = 'tkusa.admin.session'

/**
 * Admin 登录状态（session 级：换班 / 重新整理浏览器 tab 不失效，关闭 tab 即登出）。
 *
 * TODO: 目前为前端占位验证，密码明文不可用于生产。
 *       backend (Hono) 就绪后改为：POST /api/admin/login → 签发 token → 存此处。
 */
export const useAdminStore = defineStore('admin', () => {
  const isAuthenticated = ref(sessionStorage.getItem(SESSION_KEY) === '1')

  /** 占位密码，backend 上线后移除 */
  const PLACEHOLDER_PASSWORD = 'tku2026'

  function login(password: string): boolean {
    // TODO: 换成后端 API 验证
    if (password.trim() !== PLACEHOLDER_PASSWORD) return false
    isAuthenticated.value = true
    sessionStorage.setItem(SESSION_KEY, '1')
    return true
  }

  function logout() {
    isAuthenticated.value = false
    sessionStorage.removeItem(SESSION_KEY)
  }

  return { isAuthenticated, login, logout }
})
