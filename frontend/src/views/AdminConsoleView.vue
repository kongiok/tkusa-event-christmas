<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import { useAdminStore } from '@/stores/admin'

/**
 * ③ Admin 後台主儀表板（独立 layout，含列印样式支持）
 * TODO: 接入 Firebase / backend：
 *       - onValue 监听 orders → 渲染表格与统计
 *       - claimTicket(passId) → update claimedPaperTicket
 *       - exportAllToPDF() → 全量渲染后 window.print()
 *       - clearAllData() → 重置库存与流水号
 */
const router = useRouter()
const admin = useAdminStore()

const keyword = ref('')
const statusFilter = ref('ALL')

function logout() {
  admin.logout()
  router.push({ name: 'admin-login' })
}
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
            class="border-2 border-base-content bg-secondary px-4 py-2 text-secondary-content hover:bg-tku-green-dark"
          >
            ⬇ Export PDF
          </button>
          <button
            type="button"
            class="border-2 border-base-content bg-base-100 px-4 py-2 hover:bg-base-300"
            @click="router.go(0)"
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
           统计看板
           ============================================================ -->
      <section class="no-print mt-6 grid grid-cols-3 gap-4 font-mono">
        <div class="border-2 border-primary bg-base-100 p-4 text-center">
          <p class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
            Total Orders / 總索票
          </p>
          <p class="mt-1 text-3xl font-black text-primary">—</p>
        </div>
        <div class="border-2 border-secondary bg-base-100 p-4 text-center">
          <p class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
            Claimed / 已發放
          </p>
          <p class="mt-1 text-3xl font-black text-secondary">—</p>
        </div>
        <div class="border-2 border-warning bg-base-100 p-4 text-center">
          <p class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
            Unclaimed / 未領取
          </p>
          <p class="mt-1 text-3xl font-black text-warning">—</p>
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
          placeholder="搜尋學號、姓名、憑證號碼或流水號（例如：411650123 或 1F-0001）"
          class="input flex-1 rounded-none border-2 border-base-content bg-base-200 font-mono text-sm focus:border-primary focus:outline-none"
        />
        <select
          v-model="statusFilter"
          class="select rounded-none border-2 border-base-content bg-base-200 font-mono text-sm focus:border-primary focus:outline-none"
        >
          <option value="ALL">全部狀態 (ALL)</option>
          <option value="UNCLAIMED">僅顯示 未領取 (UNCLAIMED)</option>
          <option value="CLAIMED">僅顯示 已領取 (CLAIMED)</option>
        </select>
        <button
          type="button"
          class="border-2 border-base-content bg-secondary px-6 py-2 font-mono text-xs font-black uppercase tracking-widest text-secondary-content hover:bg-tku-green-dark"
        >
          Search
        </button>
      </section>

      <!-- ============================================================
           订单列表
           ============================================================ -->
      <section class="mt-6 border-2 border-base-content bg-base-100">
        <div class="overflow-x-auto">
          <table class="table w-full text-sm">
            <thead class="bg-secondary font-mono text-xs uppercase tracking-widest text-secondary-content">
              <tr>
                <th class="rounded-none">Serial No. / 流水號</th>
                <th class="rounded-none">Pass ID</th>
                <th class="rounded-none">Student ID</th>
                <th class="rounded-none">Name</th>
                <th class="rounded-none">Ticket Type</th>
                <th class="rounded-none">Time</th>
                <th class="rounded-none">Status</th>
                <th class="no-print rounded-none">Action</th>
              </tr>
            </thead>
            <tbody>
              <!-- TODO: v-for 渲染 orders（排序：流水号 localeCompare） -->
              <tr>
                <td colspan="8" class="py-10 text-center font-mono text-base-content/50">
                  NO RECORDS — 資料源尚未接入（Firebase / Backend）
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>
