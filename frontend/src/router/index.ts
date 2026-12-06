import { createRouter, createWebHistory } from 'vue-router'
import { useAdminStore } from '@/stores/admin'
import { usePassVerificationStore } from '@/stores/passVerification'
import HomeView from '@/views/HomeView.vue'

declare module 'vue-router' {
  interface RouteMeta {
    /** false 时不渲染全站 header / footer（Admin 独立 layout） */
    chrome?: boolean
    /** 需要 admin 登入 */
    requiresAuth?: boolean
    /** 需要先通过 /pass 查询核对才能访问 */
    verifiedOnly?: boolean
    /** document.title */
    title?: string
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
      meta: { title: '聖淡江至演唱會' },
    },
    {
      // ① 索票：填写資訊並搶票
      path: '/ticket',
      name: 'ticket-form',
      component: () => import('@/views/TicketFormView.vue'),
      meta: { title: '線上索票' },
    },
    {
      path: '/ticket/:passId',
      name: 'ticket-result',
      component: () => import('@/views/TicketResultView.vue'),
      props: true,
      meta: { title: '索票成功' },
    },
    {
      // ② 查询：搜尋並呼叫 QRCode 授權碼
      path: '/pass',
      name: 'pass-lookup',
      component: () => import('@/views/PassLookupView.vue'),
      meta: { title: '查詢我的票' },
    },
    {
      path: '/pass/:passId',
      name: 'pass-detail',
      component: () => import('@/views/PassDetailView.vue'),
      props: true,
      meta: { title: 'QRCode 授權碼', verifiedOnly: true },
    },
    {
      // ③ Admin：独立 layout + 登入守卫
      path: '/admin',
      name: 'admin-login',
      component: () => import('@/views/AdminLoginView.vue'),
      meta: { title: 'ADMIN LOGIN', chrome: false },
    },
    {
      path: '/admin/console',
      name: 'admin-console',
      component: () => import('@/views/AdminConsoleView.vue'),
      meta: { title: '領票管理後台', chrome: false, requiresAuth: true },
    },
    {
      path: '/admin/scan',
      name: 'admin-scan',
      component: () => import('@/views/AdminScanView.vue'),
      meta: { title: '掃描核對', chrome: false, requiresAuth: true },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { title: '404 — 頁面不存在' },
    },
  ],
})

router.beforeEach(async (to) => {
  // Admin 守卫：未登入一律回登入页
  if (to.meta.requiresAuth) {
    const admin = useAdminStore()
    if (!(await admin.ensureSession())) {
      return { name: 'admin-login', query: { redirect: to.fullPath } }
    }
  }

  // QR 守卫：/pass/:passId 必须先通过 /pass 查询核对
  if (to.meta.verifiedOnly) {
    const passStore = usePassVerificationStore()
    const passId = String(to.params.passId ?? '')
    if (!passStore.isVerified(passId)) {
      return { name: 'pass-lookup', query: { denied: passId } }
    }
  }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} ｜ 聖淡江至演唱會` : '聖淡江至演唱會'
})

export default router
