<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import SectionLabel from './SectionLabel.vue'
import { api, ApiError, formatSeat, formatSerial, type AdminOrder, type AuditLog, type Floor } from '@/api'

/**
 * 後台訂單編輯：
 * 1. 修改訂購人姓名
 * 2. 增減座位（已領票、已入場或已取消的訂單不能改座位，與後端規則一致）
 * 3. 領票／入場紀錄：標記或撤銷，並列出操作歷史
 * 4. 刪除訂單（取消訂單：座位放回可售，紀錄保留）
 */
const { order } = defineProps<{ order: AdminOrder }>()
const emit = defineEmits<{
  updated: [order: AdminOrder]
  close: []
  unauthorized: []
}>()

/** 同一張訂單的座位上限，與後端 config.maxPerStudent 相同 */
const MAX_QTY = 4

const ACTION_LABELS: Record<string, string> = {
  update: '修改資料',
  change_seats: '修改座位',
  cancel: '刪除訂單',
  claim: '核發紙本票',
  revoke_claim: '撤銷領票',
  check_in: '確認入場',
  revoke_check_in: '撤銷入場',
  import: '從舊系統匯入',
}

const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const busy = ref(false)
const errorMsg = ref('')
const freeSeats = ref<string[]>([])
const addLabel = ref('')
const nameInput = ref(order.name)
const logs = ref<AuditLog[]>([])

watch(
  () => order.name,
  (name) => (nameInput.value = name),
)

const isActive = computed(() => order.status === 'active')
const seatsEditable = computed(() => isActive.value && !order.claimedAt && !order.checkedInAt)
const labels = computed(() => order.seats.map((s) => s.label))
const canAdd = computed(() => seatsEditable.value && labels.value.length < MAX_QTY && !!addLabel.value)
const canRemove = computed(() => seatsEditable.value && labels.value.length > 1)
const nameChanged = computed(() => nameInput.value.trim() !== '' && nameInput.value.trim() !== order.name)

const statusText = computed(() => {
  if (order.status === 'cancelled') return '已刪除'
  if (order.checkedInAt) return '已入場'
  if (order.claimedAt) return '已領票未入場'
  return '未領取'
})

const formatTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString('zh-TW', { hour12: false }) : '—')

function handleError(err: unknown) {
  if (err instanceof ApiError && err.status === 401) {
    emit('unauthorized')
    return
  }
  errorMsg.value = err instanceof ApiError ? err.message : '系統錯誤，請稍後再試'
}

async function loadFreeSeats() {
  if (!seatsEditable.value) return
  try {
    freeSeats.value = (await api.admin.freeSeats(order.floor as Floor)).seats
    addLabel.value = ''
  } catch (err) {
    handleError(err)
  }
}

async function loadLogs() {
  try {
    logs.value = await api.admin.auditLogs(order.id)
  } catch (err) {
    handleError(err)
  }
}

async function run(action: () => Promise<AdminOrder>) {
  busy.value = true
  errorMsg.value = ''
  try {
    emit('updated', await action())
    // 等父層把新的訂單傳進來，seatsEditable 才會是最新的
    await nextTick()
    await Promise.all([loadFreeSeats(), loadLogs()])
  } catch (err) {
    handleError(err)
  } finally {
    busy.value = false
  }
}

// ---------- 1. 姓名 ----------

function saveName() {
  const name = nameInput.value.trim()
  if (!nameChanged.value) return
  if (!confirm(`將訂購人姓名由「${order.name}」改為「${name}」？\n使用者之後需以新姓名查詢票券。`)) return
  run(() => api.admin.rename(order.id, name))
}

// ---------- 2. 座位 ----------

function removeSeat(label: string) {
  if (!confirm(`刪除座位 ${formatSeat(label)}？此座位會放回可售。`)) return
  run(() => api.admin.setSeats(order.id, labels.value.filter((l) => l !== label)))
}

function addSeat() {
  if (!addLabel.value) return
  run(() => api.admin.setSeats(order.id, [...labels.value, addLabel.value]))
}

// ---------- 3. 領票／入場紀錄 ----------

function toggleClaim() {
  if (order.claimedAt) {
    if (!confirm('撤銷領票紀錄？請確認紙本票已收回。')) return
    run(() => api.admin.revokeClaim(order.id))
  } else {
    if (!confirm(`核發紙本票：${formatSerial(order.serial)}（${order.qty} 張）？`)) return
    run(() => api.admin.claim(order.id))
  }
}

function toggleCheckIn() {
  if (order.checkedInAt) {
    if (!confirm('撤銷入場紀錄？')) return
    run(() => api.admin.revokeCheckIn(order.id))
  } else {
    if (!confirm(`確認入場：${formatSerial(order.serial)}（${order.qty} 張）？`)) return
    run(() => api.admin.checkIn(order.id))
  }
}

function describeLog(log: AuditLog) {
  const { before, after } = log
  if (log.action === 'update' && before && after) {
    const parts: string[] = []
    if (before.name !== after.name) parts.push(`姓名 ${before.name} → ${after.name}`)
    if (before.studentId !== after.studentId) parts.push(`學號 ${before.studentId} → ${after.studentId}`)
    return parts.join('；')
  }
  if (log.action === 'change_seats' && before && after) {
    const fmt = (v: unknown) => (Array.isArray(v) ? v.map((l) => formatSeat(String(l), '')).join('、') : '')
    return `${fmt(before.seats)} → ${fmt(after.seats)}`
  }
  return ''
}

// ---------- 4. 刪除 ----------

function deleteOrder() {
  if (
    !confirm(
      `刪除訂單 ${formatSerial(order.serial)}（${order.name}，${order.qty} 張）？\n所有座位會放回可售，此操作無法復原。`,
    )
  )
    return
  run(() => api.admin.cancel(order.id))
}

onMounted(() => {
  dialog.value?.showModal()
  loadFreeSeats()
  loadLogs()
})
</script>

<template>
  <dialog
    ref="dialog"
    class="m-auto max-h-[90vh] w-[min(92vw,40rem)] overflow-y-auto border-2 border-base-content bg-base-100 p-0 font-mono text-base-content shadow-none backdrop:bg-base-content/50"
    @close="emit('close')"
  >
    <div
      class="sticky top-0 z-10 flex items-center justify-between border-b-2 border-base-content bg-secondary px-5 py-3 text-secondary-content"
    >
      <span class="text-sm font-black uppercase tracking-widest">{{ formatSerial(order.serial) }}</span>
      <div class="flex items-center gap-3">
        <span class="border-2 border-secondary-content px-2 py-0.5 text-[10px] font-black uppercase tracking-widest">
          {{ statusText }}
        </span>
        <button type="button" class="text-lg font-black leading-none" aria-label="關閉" @click="dialog?.close()">
          ✕
        </button>
      </div>
    </div>

    <div class="flex flex-col gap-6 p-5 text-sm">
      <dl class="grid grid-cols-2 gap-x-6 gap-y-2">
        <div>
          <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Student</dt>
          <dd>{{ order.studentId }}</dd>
        </div>
        <div>
          <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Created</dt>
          <dd class="text-xs">{{ formatTime(order.createdAt) }}</dd>
        </div>
        <div v-if="order.legacyPassId">
          <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Legacy / 舊票號</dt>
          <dd>{{ order.legacyPassId }}</dd>
        </div>
      </dl>

      <!-- 1. 訂購人姓名 -->
      <section class="flex flex-col gap-2">
        <SectionLabel class="block">Name / 訂購人姓名</SectionLabel>
        <form class="flex flex-col gap-2 md:flex-row" @submit.prevent="saveName">
          <input
            v-model="nameInput"
            type="text"
            maxlength="30"
            class="input flex-1 rounded-none border-2 border-base-content bg-base-200 font-sans text-sm focus:border-primary focus:outline-none"
            :disabled="busy"
          />
          <button
            type="submit"
            class="border-2 border-base-content bg-secondary px-5 py-2 text-xs font-black uppercase tracking-widest text-secondary-content hover:bg-tku-green-dark disabled:opacity-40"
            :disabled="busy || !nameChanged"
          >
            儲存
          </button>
        </form>
      </section>

      <!-- 2. 座位 -->
      <section class="flex flex-col gap-2">
        <SectionLabel class="block">Seats / 座位（{{ order.floor }} × {{ order.qty }}）</SectionLabel>
        <ul class="flex flex-col divide-y-2 divide-base-content/15 border-2 border-base-content">
          <li v-for="s in order.seats" :key="s.label" class="flex items-center justify-between gap-4 px-4 py-2">
            <span class="font-black">{{ formatSeat(s.label) }}</span>
            <button
              v-if="seatsEditable"
              type="button"
              class="border-2 border-error px-3 py-1 text-xs font-black uppercase tracking-widest text-error hover:bg-error hover:text-error-content disabled:opacity-30"
              :disabled="busy || !canRemove"
              :title="canRemove ? '' : '至少保留 1 個座位；要清空請刪除訂單'"
              @click="removeSeat(s.label)"
            >
              減少
            </button>
          </li>
          <li v-if="order.seats.length === 0" class="px-4 py-2 text-base-content/60">沒有座位</li>
        </ul>

        <div v-if="seatsEditable" class="flex flex-col gap-2 md:flex-row">
          <select
            v-model="addLabel"
            class="select flex-1 rounded-none border-2 border-base-content bg-base-200 font-mono text-sm focus:border-primary focus:outline-none"
            :disabled="busy || labels.length >= MAX_QTY"
          >
            <option value="">選擇空位（{{ freeSeats.length }} 個可售）</option>
            <option v-for="label in freeSeats" :key="label" :value="label">{{ formatSeat(label) }}</option>
          </select>
          <button
            type="button"
            class="border-2 border-base-content bg-secondary px-5 py-2 text-xs font-black uppercase tracking-widest text-secondary-content hover:bg-tku-green-dark disabled:opacity-40"
            :disabled="busy || !canAdd"
            @click="addSeat"
          >
            增加
          </button>
        </div>
        <p v-if="seatsEditable && labels.length >= MAX_QTY" class="text-xs text-base-content/60">
          已達每筆訂單上限 {{ MAX_QTY }} 張
        </p>
        <p v-if="!seatsEditable" class="border-2 border-warning bg-warning/10 px-4 py-2 text-xs font-bold text-warning">
          {{ isActive ? '已領票或已入場，不能修改座位；如需修改請先撤銷下方紀錄' : '訂單已刪除，不能修改座位' }}
        </p>
      </section>

      <!-- 3. 領票／入場紀錄 -->
      <section class="flex flex-col gap-2">
        <SectionLabel class="block">Records / 領票及入場紀錄</SectionLabel>
        <ul class="flex flex-col divide-y-2 divide-base-content/15 border-2 border-base-content">
          <li class="flex items-center justify-between gap-4 px-4 py-2">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Claimed / 領票</p>
              <p class="text-xs">{{ order.claimedAt ? formatTime(order.claimedAt) : '未領取' }}</p>
            </div>
            <button
              v-if="isActive"
              type="button"
              class="border-2 px-3 py-1 text-xs font-black uppercase tracking-widest disabled:opacity-40"
              :class="
                order.claimedAt
                  ? 'border-error text-error hover:bg-error hover:text-error-content'
                  : 'border-base-content bg-primary text-primary-content hover:bg-tku-red-dark'
              "
              :disabled="busy"
              @click="toggleClaim"
            >
              {{ order.claimedAt ? '撤銷' : '核發' }}
            </button>
          </li>
          <li class="flex items-center justify-between gap-4 px-4 py-2">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Entered / 入場</p>
              <p class="text-xs">{{ order.checkedInAt ? formatTime(order.checkedInAt) : '未入場' }}</p>
            </div>
            <button
              v-if="isActive"
              type="button"
              class="border-2 px-3 py-1 text-xs font-black uppercase tracking-widest disabled:opacity-40"
              :class="
                order.checkedInAt
                  ? 'border-error text-error hover:bg-error hover:text-error-content'
                  : 'border-base-content bg-secondary text-secondary-content hover:bg-tku-green-dark'
              "
              :disabled="busy"
              @click="toggleCheckIn"
            >
              {{ order.checkedInAt ? '撤銷' : '入場' }}
            </button>
          </li>
        </ul>

        <details v-if="logs.length > 0" class="border-2 border-base-content/30">
          <summary class="cursor-pointer px-4 py-2 text-xs font-black uppercase tracking-widest">
            操作歷史（{{ logs.length }}）
          </summary>
          <ol class="flex flex-col divide-y divide-base-content/15 border-t-2 border-base-content/15 text-xs">
            <li v-for="log in logs" :key="log.id" class="flex flex-col gap-0.5 px-4 py-2">
              <div class="flex justify-between gap-4">
                <span class="font-black">{{ ACTION_LABELS[log.action] ?? log.action }}</span>
                <span class="text-base-content/60">{{ formatTime(log.created_at) }}</span>
              </div>
              <span v-if="describeLog(log)" class="font-sans">{{ describeLog(log) }}</span>
              <span class="text-base-content/50">by {{ log.admin_student_id ?? '—' }}</span>
            </li>
          </ol>
        </details>
      </section>

      <p
        v-if="errorMsg"
        role="alert"
        class="border-2 border-error bg-error/10 px-4 py-2 text-xs font-bold text-error"
      >
        {{ errorMsg }}
      </p>

      <!-- 4. 刪除訂單 -->
      <div class="flex flex-wrap justify-between gap-3 border-t-2 border-base-content/15 pt-4">
        <button
          v-if="isActive"
          type="button"
          class="border-2 border-error bg-error/10 px-4 py-2 text-xs font-black uppercase tracking-widest text-error hover:bg-error hover:text-error-content disabled:opacity-40"
          :disabled="busy"
          @click="deleteOrder"
        >
          ✕ 刪除訂單
        </button>
        <span v-else />
        <button
          type="button"
          class="border-2 border-base-content bg-base-100 px-5 py-2 text-xs font-black uppercase tracking-widest hover:bg-base-300"
          @click="dialog?.close()"
        >
          關閉
        </button>
      </div>
    </div>
  </dialog>
</template>
