<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import OrderDetailDialog from '@/components/OrderDetailDialog.vue'
import { api, ApiError, formatSeat, formatSerial, type AdminOrder, type OrderState } from '@/api'
import { useAdminStore } from '@/stores/admin'

/**
 * ③ Admin 後台主儀表板（独立 layout，含列印样式支持）
 * TODO: clearAllData() → 後端尚無重置 API
 */
const router = useRouter()
const admin = useAdminStore()

const PAGE_SIZE = 50
const STATE_MAP: Record<string, OrderState | undefined> = {
  ALL: undefined,
  UNCLAIMED: 'unclaimed',
  CLAIMED: 'claimed',
  CHECKED_IN: 'checked_in',
  CANCELLED: 'cancelled',
}

const keyword = ref('')
const statusFilter = ref('ALL')
const orders = ref<AdminOrder[]>([])
const total = ref(0)
const page = ref(1)
const stats = ref<{ unclaimed: number; claimed: number; checkedIn: number } | null>(null)
const loading = ref(false)
const exporting = ref(false)
/** 正在處理的訂單 id，避免重複點擊 */
const busyId = ref<number | null>(null)
const errorMsg = ref('')

const serialPanelOpen = ref(false)
const serialForm = reactive({ studentId: '', name: '' })
const serialSearching = ref(false)
const serialError = ref('')
const serialResults = ref<AdminOrder[] | null>(null)

/** 目前開啟詳情的訂單；null 代表沒有開啟 */
const selected = ref<AdminOrder | null>(null)

function replaceOrder(updated: AdminOrder) {
  orders.value = orders.value.map((o) => (o.id === updated.id ? updated : o))
  if (serialResults.value) {
    serialResults.value = serialResults.value.map((o) => (o.id === updated.id ? updated : o))
  }
  selected.value = updated
  loadStats().catch(() => {})
}

function onDetailUpdated(updated: AdminOrder) {
  replaceOrder(updated)
}

function onDetailUnauthorized() {
  selected.value = null
  handleError(new ApiError(401, 'UNAUTHORIZED', '登入逾時'))
}

async function searchSerial() {
  serialError.value = ''
  serialResults.value = null
  const studentId = serialForm.studentId.trim()
  const name = serialForm.name.trim()
  if (!/^\d{9}$/.test(studentId)) {
    serialError.value = '請輸入 9 位數學號'
    return
  }
  if (!name) {
    serialError.value = '請輸入姓名'
    return
  }
  serialSearching.value = true
  try {
    serialResults.value = (await api.admin.serialLookup(studentId, name)).items
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) handleError(err)
    else serialError.value = err instanceof ApiError ? err.message : '系統錯誤，請稍後再試'
  } finally {
    serialSearching.value = false
  }
}

async function copySerial(serial: string) {
  await navigator.clipboard?.writeText(serial).catch(() => {})
}

const pageCount = computed(() => Math.max(Math.ceil(total.value / PAGE_SIZE), 1))

function handleError(err: unknown) {
  if (err instanceof ApiError && err.status === 401) {
    admin.markLoggedOut()
    router.push({ name: 'admin-login', query: { redirect: '/admin/console' } })
    return
  }
  errorMsg.value = err instanceof ApiError ? err.message : '系統錯誤，請稍後再試'
}

async function loadStats() {
  const [unclaimed, claimed, checkedIn] = await Promise.all([
    api.admin.orders({ state: 'unclaimed', pageSize: 1 }),
    api.admin.orders({ state: 'claimed', pageSize: 1 }),
    api.admin.orders({ state: 'checked_in', pageSize: 1 }),
  ])
  stats.value = { unclaimed: unclaimed.total, claimed: claimed.total, checkedIn: checkedIn.total }
}

async function loadOrders() {
  const res = await api.admin.orders({
    q: keyword.value.trim(),
    state: STATE_MAP[statusFilter.value],
    page: page.value,
    pageSize: PAGE_SIZE,
  })
  orders.value = res.items
  total.value = res.total
}

async function refresh() {
  errorMsg.value = ''
  loading.value = true
  try {
    await Promise.all([loadOrders(), loadStats()])
  } catch (err) {
    handleError(err)
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  refresh()
}

function goPage(n: number) {
  page.value = Math.min(Math.max(n, 1), pageCount.value)
  refresh()
}

const ACTIONS = {
  claim: { label: '核發紙本票', run: api.admin.claim },
  checkIn: { label: '確認入場', run: api.admin.checkIn },
} as const

async function act(order: AdminOrder, action: keyof typeof ACTIONS) {
  const { label, run } = ACTIONS[action]
  if (!confirm(`${label}：${formatSerial(order.serial)}（${order.name}，${order.qty} 張）？`)) return
  busyId.value = order.id
  errorMsg.value = ''
  try {
    const updated = await run(order.id)
    orders.value = orders.value.map((o) => (o.id === updated.id ? updated : o))
    await loadStats()
  } catch (err) {
    handleError(err)
  } finally {
    busyId.value = null
  }
}

/** 依目前的搜尋條件載入所有頁面後列印 */
async function exportAll() {
  exporting.value = true
  errorMsg.value = ''
  try {
    const all: AdminOrder[] = []
    for (let p = 1; ; p++) {
      const res = await api.admin.orders({
        q: keyword.value.trim(),
        state: STATE_MAP[statusFilter.value],
        page: p,
        pageSize: 200,
      })
      all.push(...res.items)
      if (all.length >= res.total || res.items.length === 0) break
    }
    orders.value = all.sort((a, b) => a.serial.localeCompare(b.serial))
    await nextTick()
    window.print()
  } catch (err) {
    handleError(err)
  } finally {
    exporting.value = false
    await refresh()
  }
}

async function logout() {
  await admin.logout()
  router.push({ name: 'admin-login' })
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('zh-TW', { hour12: false })
}

onMounted(refresh)
</script>

<template>
  <div id="admin-content" class="min-h-screen bg-base-200">
    <div class="mx-auto max-w-7xl px-4 py-6 md:px-8">
      <!-- ============================================================
           列印专用抬头（屏幕下隐藏，@media print 时显示）
           ============================================================ -->
      <div id="print-header" class="print-header hidden border-b-2 border-secondary pb-3">
        <h1 class="font-serif text-xl font-black text-primary">
          2026 聖淡江至校園演唱會 ｜ 線上索票總名單報表
        </h1>
        <p class="mt-1 font-mono text-xs text-base-content/70">
          領票時間：12/7 ~ 12/11 ｜ 領票地點：SG203（學生會會辦）｜ 會員資格：本學期初有繳納學生會費者
        </p>
      </div>

      <!-- ============================================================
           工具栏
           ============================================================ -->
      <header
        class="no-print flex flex-col justify-between gap-4 border-b-2 border-base-content pb-5 md:flex-row md:items-center"
      >
        <div>
          <SectionLabel class="block tracking-[0.4em]">Admin Console / 現場領票核對</SectionLabel>
          <h1 class="mt-1 font-serif text-2xl font-black tracking-wide md:text-3xl">
            領票管理後台
          </h1>
        </div>
        <div class="flex flex-wrap gap-2 font-mono text-xs font-black uppercase tracking-widest">
          <button
            type="button"
            class="border-2 border-base-content bg-base-100 px-4 py-2 hover:bg-base-300"
            :class="{ 'bg-base-300': serialPanelOpen }"
            @click="serialPanelOpen = !serialPanelOpen"
          >
            ⌕ Find Serial
          </button>
          <RouterLink
            :to="{ name: 'admin-scan' }"
            class="border-2 border-base-content bg-primary px-4 py-2 text-primary-content hover:bg-tku-red-dark"
          >
            ▣ Scan QR
          </RouterLink>
          <button
            type="button"
            class="border-2 border-base-content bg-secondary px-4 py-2 text-secondary-content hover:bg-tku-green-dark"
            :disabled="exporting"
            @click="exportAll"
          >
            {{ exporting ? '⬇ Loading…' : '⬇ Export PDF' }}
          </button>
          <button
            type="button"
            class="border-2 border-base-content bg-base-100 px-4 py-2 hover:bg-base-300"
            :disabled="loading"
            @click="refresh"
          >
            ↻ Refresh
          </button>
          <button
            type="button"
            class="border-2 border-error bg-error/10 px-4 py-2 text-error hover:bg-error hover:text-error-content"
          >
            ✕ Reset System
          </button>
          <button
            type="button"
            class="border-2 border-base-content bg-base-content px-4 py-2 text-base-100 hover:bg-primary"
            @click="logout"
          >
            Logout
          </button>
        </div>
      </header>

      <!-- ============================================================
           查訂單編號：依學號＋姓名找出使用者的序號
           ============================================================ -->
      <section
        v-if="serialPanelOpen"
        class="no-print mt-6 border-2 border-base-content bg-base-100 p-4"
      >
        <SectionLabel class="block">Find Serial / 查訂單編號</SectionLabel>
        <form class="mt-3 flex flex-col gap-3 md:flex-row" @submit.prevent="searchSerial">
          <input
            v-model.trim="serialForm.studentId"
            type="text"
            inputmode="numeric"
            maxlength="9"
            placeholder="學號"
            class="input flex-1 rounded-none border-2 border-base-content bg-base-200 font-mono text-sm focus:border-primary focus:outline-none"
          />
          <input
            v-model.trim="serialForm.name"
            type="text"
            placeholder="姓名"
            class="input flex-1 rounded-none border-2 border-base-content bg-base-200 text-sm focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            class="border-2 border-base-content bg-secondary px-6 py-2 font-mono text-xs font-black uppercase tracking-widest text-secondary-content hover:bg-tku-green-dark disabled:opacity-40"
            :disabled="serialSearching"
          >
            {{ serialSearching ? 'Searching…' : 'Search' }}
          </button>
        </form>

        <p v-if="serialError" role="alert" class="mt-3 font-mono text-xs font-bold text-error">
          {{ serialError }}
        </p>

        <div v-if="serialResults" class="mt-4 overflow-x-auto">
          <p v-if="serialResults.length === 0" class="font-mono text-xs text-base-content/60">
            查無符合的訂單（學號與姓名需完全相符，空白與全形半形會被忽略）
          </p>
          <table v-else class="table w-full text-sm">
            <thead class="bg-base-200 font-mono text-xs uppercase tracking-widest">
              <tr>
                <th class="rounded-none">Serial / 序號</th>
                <th class="rounded-none">Floor</th>
                <th class="rounded-none">Status</th>
                <th class="rounded-none"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="o in serialResults" :key="o.id" class="font-mono">
                <td>
                  <button
                    type="button"
                    class="font-black text-primary underline decoration-2 underline-offset-4 hover:text-tku-red-dark"
                    @click="selected = o"
                  >
                    {{ formatSerial(o.serial) }}
                  </button>
                </td>
                <td>{{ o.floor }} × {{ o.qty }}</td>
                <td class="text-xs">
                  <template v-if="o.status === 'cancelled'">已取消</template>
                  <template v-else-if="o.checkedInAt">已入場</template>
                  <template v-else-if="o.claimedAt">已領票未入場</template>
                  <template v-else>未領取</template>
                </td>
                <td>
                  <button
                    type="button"
                    class="border-2 border-base-content bg-base-100 px-3 py-1 text-xs font-black uppercase tracking-widest hover:bg-base-300"
                    @click="copySerial(formatSerial(o.serial))"
                  >
                    Copy
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- ============================================================
           统计看板
           ============================================================ -->
      <section class="no-print mt-6 grid grid-cols-2 gap-4 font-mono md:grid-cols-4">
        <div class="border-2 border-primary bg-base-100 p-4 text-center">
          <p class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
            Total Orders / 總索票
          </p>
          <p class="mt-1 text-3xl font-black text-primary">
            {{ stats ? stats.unclaimed + stats.claimed + stats.checkedIn : '—' }}
          </p>
        </div>
        <div class="border-2 border-warning bg-base-100 p-4 text-center">
          <p class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
            Unclaimed / 未領取
          </p>
          <p class="mt-1 text-3xl font-black text-warning">{{ stats?.unclaimed ?? '—' }}</p>
        </div>
        <div class="border-2 border-secondary bg-base-100 p-4 text-center">
          <p class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
            Claimed / 已領票未入場
          </p>
          <p class="mt-1 text-3xl font-black text-secondary">{{ stats?.claimed ?? '—' }}</p>
        </div>
        <div class="border-2 border-success bg-base-100 p-4 text-center">
          <p class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
            Checked In / 已入場
          </p>
          <p class="mt-1 text-3xl font-black text-success">{{ stats?.checkedIn ?? '—' }}</p>
        </div>
      </section>

      <!-- ============================================================
           搜尋與過濾
           ============================================================ -->
      <section
        class="no-print mt-6 flex flex-col gap-3 border-2 border-base-content bg-base-100 p-4 md:flex-row"
      >
        <input
          v-model="keyword"
          type="text"
          placeholder="搜尋學號、姓名或序號（例如：411650123 或 ABCD-EFGH-JKLM）"
          class="input flex-1 rounded-none border-2 border-base-content bg-base-200 font-mono text-sm focus:border-primary focus:outline-none"
          @keyup.enter="search"
        />
        <select
          v-model="statusFilter"
          class="select rounded-none border-2 border-base-content bg-base-200 font-mono text-sm focus:border-primary focus:outline-none"
          @change="search"
        >
          <option value="ALL">全部狀態 (ALL)</option>
          <option value="UNCLAIMED">僅顯示 未領取 (UNCLAIMED)</option>
          <option value="CLAIMED">僅顯示 已領票未入場 (CLAIMED)</option>
          <option value="CHECKED_IN">僅顯示 已入場 (CHECKED IN)</option>
          <option value="CANCELLED">僅顯示 已取消 (CANCELLED)</option>
        </select>
        <button
          type="button"
          class="border-2 border-base-content bg-secondary px-6 py-2 font-mono text-xs font-black uppercase tracking-widest text-secondary-content hover:bg-tku-green-dark"
          @click="search"
        >
          Search
        </button>
      </section>

      <p
        v-if="errorMsg"
        role="alert"
        class="no-print mt-4 border-2 border-error bg-error/10 px-4 py-3 font-mono text-xs font-bold text-error"
      >
        {{ errorMsg }}
      </p>

      <!-- ============================================================
           订单列表
           ============================================================ -->
      <section class="mt-6 border-2 border-base-content bg-base-100">
        <div class="overflow-x-auto">
          <table class="table w-full text-sm">
            <thead class="bg-secondary font-mono text-xs uppercase tracking-widest text-secondary-content">
              <tr>
                <th class="rounded-none">Serial No. / 序號</th>
                <th class="rounded-none">Seats</th>
                <th class="rounded-none">Student ID</th>
                <th class="rounded-none">Name</th>
                <th class="rounded-none">Ticket Type</th>
                <th class="rounded-none">Time</th>
                <th class="rounded-none">Claimed / 領票</th>
                <th class="rounded-none">Entered / 入場</th>
                <th class="no-print rounded-none">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="o in orders"
                :key="o.id"
                class="cursor-pointer font-mono hover:bg-base-200"
                :class="{ 'opacity-50': o.status === 'cancelled' }"
                @click="selected = o"
              >
                <td>
                  <button
                    type="button"
                    class="font-black text-primary underline decoration-2 underline-offset-4 hover:text-tku-red-dark"
                    @click.stop="selected = o"
                  >
                    {{ formatSerial(o.serial) }}
                  </button>
                </td>
                <td class="text-xs">{{ o.seats.map((s) => formatSeat(s.label, '')).join('、') || '—' }}</td>
                <td>{{ o.studentId }}</td>
                <td class="font-sans">{{ o.name }}</td>
                <td>{{ o.floor }} × {{ o.qty }}</td>
                <td class="text-xs">{{ formatTime(o.createdAt) }}</td>
                <td class="text-xs">
                  <template v-if="o.status === 'cancelled'">已刪除</template>
                  <template v-else>{{ o.claimedAt ? formatTime(o.claimedAt) : '未領取' }}</template>
                </td>
                <td class="text-xs">
                  <template v-if="o.status !== 'cancelled'">
                    {{ o.checkedInAt ? formatTime(o.checkedInAt) : '未入場' }}
                  </template>
                </td>
                <td class="no-print" @click.stop>
                  <div v-if="o.status === 'active'" class="flex gap-2">
                    <button
                      v-if="!o.claimedAt"
                      type="button"
                      class="border-2 border-base-content bg-primary px-3 py-1 text-xs font-black uppercase tracking-widest text-primary-content hover:bg-tku-red-dark"
                      :disabled="busyId === o.id"
                      @click="act(o, 'claim')"
                    >
                      核發
                    </button>
                    <button
                      v-if="!o.checkedInAt"
                      type="button"
                      class="border-2 border-base-content bg-secondary px-3 py-1 text-xs font-black uppercase tracking-widest text-secondary-content hover:bg-tku-green-dark"
                      :disabled="busyId === o.id"
                      @click="act(o, 'checkIn')"
                    >
                      入場
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="orders.length === 0">
                <td colspan="9" class="py-10 text-center font-mono text-base-content/50">
                  {{ loading ? 'LOADING…' : 'NO RECORDS — 查無訂單' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <nav
        v-if="pageCount > 1"
        class="no-print mt-4 flex items-center justify-end gap-3 font-mono text-xs font-black uppercase tracking-widest"
      >
        <button
          type="button"
          class="border-2 border-base-content bg-base-100 px-4 py-2 hover:bg-base-300 disabled:opacity-40"
          :disabled="page <= 1 || loading"
          @click="goPage(page - 1)"
        >
          ← Prev
        </button>
        <span>{{ page }} / {{ pageCount }}（共 {{ total }} 筆）</span>
        <button
          type="button"
          class="border-2 border-base-content bg-base-100 px-4 py-2 hover:bg-base-300 disabled:opacity-40"
          :disabled="page >= pageCount || loading"
          @click="goPage(page + 1)"
        >
          Next →
        </button>
      </nav>
    </div>

    <OrderDetailDialog
      v-if="selected"
      :key="selected.id"
      :order="selected"
      @updated="onDetailUpdated"
      @close="selected = null"
      @unauthorized="onDetailUnauthorized"
    />
  </div>
</template>
