import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { Order } from '@/api'

const SESSION_KEY = 'tkusa.pass.tickets'

/**
 * 本次瀏覽階段取得的票券（索票成功，或在 /pass 以序號＋學號＋姓名查詢通過）。
 * /ticket/:passId 與 /pass/:passId 都從這裡取資料；路由守衛也依此判斷是否放行 /pass/:passId。
 */
export const usePassVerificationStore = defineStore('passVerification', () => {
  const tickets = ref<Record<string, Order>>(load())

  function load(): Record<string, Order> {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? '{}')
    } catch {
      return {}
    }
  }

  function remember(order: Order) {
    tickets.value[order.serial] = order
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(tickets.value))
  }

  function get(passId: string): Order | undefined {
    return tickets.value[passId]
  }

  function isVerified(passId: string): boolean {
    return passId in tickets.value
  }

  return { remember, get, isVerified }
})
