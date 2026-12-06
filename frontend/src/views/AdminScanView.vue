<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, useTemplateRef } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import jsQR from 'jsqr'
import SectionLabel from '@/components/SectionLabel.vue'
import {
  api,
  ApiError,
  decodeTicketQr,
  formatSeat,
  formatSerial,
  formatSerialInput,
  isSerial,
  normalizeSerial,
  type AdminOrder,
  type TicketCredentials,
} from '@/api'
import { useAdminStore } from '@/stores/admin'

/**
 * ③ Admin 掃描核對頁：掃描使用者的 QR Code（序號＋學號＋姓名）→ 後端比對 → 確認領票或入場。
 * 手機瀏覽器只允許在 HTTPS（或 localhost）下開啟相機；無法使用相機時可改用手動輸入。
 */
const router = useRouter()
const admin = useAdminStore()

const video = useTemplateRef<HTMLVideoElement>('video')
const cameraOn = ref(false)
const cameraError = ref('')
const verifying = ref(false)
const busy = ref(false)
const errorMsg = ref('')
const notice = ref('')
const result = ref<AdminOrder | null>(null)
const manual = reactive<TicketCredentials>({ serial: '', studentId: '', name: '' })

let stream: MediaStream | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const canvas = document.createElement('canvas')
const SCAN_INTERVAL_MS = 150
const MAX_SCAN_WIDTH = 640

const formatTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString('zh-TW', { hour12: false }) : '')

const resultState = computed(() => {
  const o = result.value
  if (!o) return null
  if (o.checkedInAt) return { text: `已入場（${formatTime(o.checkedInAt)}）`, tone: 'success' }
  if (o.claimedAt) return { text: `已領票（${formatTime(o.claimedAt)}），尚未入場`, tone: 'secondary' }
  return { text: '尚未領票、尚未入場', tone: 'warning' }
})

function handleError(err: unknown) {
  if (err instanceof ApiError && err.status === 401) {
    admin.markLoggedOut()
    router.push({ name: 'admin-login', query: { redirect: '/admin/scan' } })
    return
  }
  errorMsg.value = err instanceof ApiError ? err.message : '系統錯誤，請稍後再試'
}

async function startCamera() {
  cameraError.value = ''
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.value = '此瀏覽器無法使用相機（需以 HTTPS 開啟），請改用下方手動輸入'
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
  } catch {
    cameraError.value = '無法開啟相機，請確認已允許相機權限，或改用下方手動輸入'
    return
  }
  cameraOn.value = true
  const el = video.value
  if (!el) return
  el.srcObject = stream
  await el.play().catch(() => {})
  scheduleScan()
}

function stopCamera() {
  clearTimeout(timer)
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  cameraOn.value = false
}

function scheduleScan() {
  clearTimeout(timer)
  timer = setTimeout(scanFrame, SCAN_INTERVAL_MS)
}

function scanFrame() {
  const el = video.value
  if (!cameraOn.value || !el || result.value || verifying.value) return
  if (el.readyState >= el.HAVE_ENOUGH_DATA && el.videoWidth > 0) {
    const scale = Math.min(1, MAX_SCAN_WIDTH / el.videoWidth)
    canvas.width = Math.round(el.videoWidth * scale)
    canvas.height = Math.round(el.videoHeight * scale)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR(data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' })
      if (code?.data) {
        const credentials = decodeTicketQr(code.data)
        if (credentials) {
          verify(credentials)
          return
        }
        errorMsg.value = '這不是本活動的票券 QR Code'
      }
    }
  }
  scheduleScan()
}

async function verify(credentials: TicketCredentials) {
  errorMsg.value = ''
  notice.value = ''
  verifying.value = true
  try {
    result.value = await api.admin.verifyTicket({
      serial: normalizeSerial(credentials.serial),
      studentId: credentials.studentId.trim(),
      name: credentials.name.trim(),
    })
  } catch (err) {
    result.value = null
    handleError(err)
    // 驗證失敗時稍候再繼續掃描，避免同一張無效 QR Code 連續觸發
    if (cameraOn.value) {
      clearTimeout(timer)
      timer = setTimeout(scanFrame, 1500)
    }
  } finally {
    verifying.value = false
  }
}

function onManualSerialInput(event: Event) {
  const el = event.target as HTMLInputElement
  manual.serial = formatSerialInput(el.value)
  el.value = manual.serial
}

function verifyManual() {
  if (!isSerial(normalizeSerial(manual.serial))) {
    errorMsg.value = '請輸入 12 碼序號（英文字母與數字，可含連字號）'
    return
  }
  if (!/^\d{9}$/.test(manual.studentId.trim())) {
    errorMsg.value = '請輸入 9 位數學號'
    return
  }
  if (!manual.name.trim()) {
    errorMsg.value = '請輸入姓名'
    return
  }
  verify(manual)
}

async function act(action: 'claim' | 'checkIn') {
  const order = result.value
  if (!order) return
  busy.value = true
  errorMsg.value = ''
  try {
    result.value = await (action === 'claim' ? api.admin.claim(order.id) : api.admin.checkIn(order.id))
    const serial = formatSerial(order.serial)
    notice.value = action === 'claim' ? `✓ ${serial} 已核發紙本票` : `✓ ${serial} 已確認入場`
  } catch (err) {
    handleError(err)
  } finally {
    busy.value = false
  }
}

function next() {
  result.value = null
  errorMsg.value = ''
  notice.value = ''
  Object.assign(manual, { serial: '', studentId: '', name: '' })
  if (cameraOn.value) scheduleScan()
}

onBeforeUnmount(stopCamera)
</script>

<template>
  <div class="min-h-screen bg-base-200">
    <div class="mx-auto max-w-3xl px-4 py-6 md:px-8">
      <header class="flex flex-col justify-between gap-4 border-b-2 border-base-content pb-5 md:flex-row md:items-center">
        <div>
          <SectionLabel class="block tracking-[0.4em]">Admin Scan / 現場核對</SectionLabel>
          <h1 class="mt-1 font-serif text-2xl font-black tracking-wide md:text-3xl">掃描票券 QR Code</h1>
        </div>
        <RouterLink
          :to="{ name: 'admin-console' }"
          class="self-start border-2 border-base-content bg-base-100 px-4 py-2 font-mono text-xs font-black uppercase tracking-widest hover:bg-base-300"
        >
          ← Console
        </RouterLink>
      </header>

      <!-- 相機 -->
      <section class="mt-6 border-2 border-base-content bg-base-100 p-4">
        <div class="relative aspect-square w-full overflow-hidden border-2 border-base-content bg-base-content md:aspect-video">
          <video ref="video" class="h-full w-full object-cover" :class="{ hidden: !cameraOn }" muted playsinline />
          <div v-if="!cameraOn" class="absolute inset-0 grid place-items-center p-6 text-center">
            <button
              type="button"
              class="border-2 border-base-100 bg-primary px-6 py-3 font-mono text-sm font-black uppercase tracking-widest text-primary-content hover:bg-tku-red-dark"
              @click="startCamera"
            >
              ▣ 開啟相機
            </button>
          </div>
          <div
            v-else-if="verifying"
            class="absolute inset-0 grid place-items-center bg-base-content/60 font-mono text-sm font-black uppercase tracking-widest text-base-100"
          >
            核對中…
          </div>
        </div>
        <div class="mt-3 flex items-center justify-between gap-4 font-mono text-xs">
          <span class="text-base-content/60">{{ cameraOn ? '將 QR Code 對準畫面中央' : '' }}</span>
          <button v-if="cameraOn" type="button" class="font-black uppercase tracking-widest underline" @click="stopCamera">
            關閉相機
          </button>
        </div>
        <p
          v-if="cameraError"
          class="mt-3 border-2 border-warning bg-warning/10 px-4 py-3 font-mono text-xs font-bold text-warning"
        >
          {{ cameraError }}
        </p>
      </section>

      <p
        v-if="errorMsg"
        role="alert"
        class="mt-4 border-2 border-error bg-error/10 px-4 py-3 font-mono text-sm font-black text-error"
      >
        ✕ {{ errorMsg }}
      </p>

      <!-- 核對結果 -->
      <section v-if="result" class="mt-4 border-2 border-success bg-base-100">
        <div class="border-b-2 border-success bg-success px-5 py-3 font-mono text-sm font-black uppercase tracking-widest text-success-content">
          ✓ 驗證通過 — {{ formatSerial(result.serial) }}
        </div>
        <div class="grid gap-2 p-5 font-mono text-sm md:grid-cols-2">
          <p><span class="text-base-content/60">學號 </span>{{ result.studentId }}</p>
          <p><span class="text-base-content/60">姓名 </span><span class="font-sans">{{ result.name }}</span></p>
          <p><span class="text-base-content/60">張數 </span>{{ result.floor }} × {{ result.qty }}</p>
          <p>
            <span class="text-base-content/60">座位 </span>
            {{ result.seats.map((s) => formatSeat(s.label, '')).join('、') }}
          </p>
        </div>
        <p
          v-if="resultState"
          class="mx-5 border-2 px-4 py-2 font-mono text-xs font-black"
          :class="{
            'border-success text-success': resultState.tone === 'success',
            'border-secondary text-secondary': resultState.tone === 'secondary',
            'border-warning text-warning': resultState.tone === 'warning',
          }"
        >
          {{ resultState.text }}
        </p>
        <p v-if="notice" class="mx-5 mt-3 font-mono text-sm font-black text-success">{{ notice }}</p>
        <div class="flex flex-wrap gap-3 p-5 font-mono text-sm font-black uppercase tracking-widest">
          <button
            type="button"
            class="border-2 border-base-content bg-primary px-5 py-3 text-primary-content hover:bg-tku-red-dark disabled:opacity-40"
            :disabled="busy || !!result.claimedAt"
            @click="act('claim')"
          >
            {{ result.claimedAt ? '已核發紙本票' : '核發紙本票' }}
          </button>
          <button
            type="button"
            class="border-2 border-base-content bg-secondary px-5 py-3 text-secondary-content hover:bg-tku-green-dark disabled:opacity-40"
            :disabled="busy || !!result.checkedInAt"
            @click="act('checkIn')"
          >
            {{ result.checkedInAt ? '已入場' : '確認入場' }}
          </button>
          <button
            type="button"
            class="border-2 border-base-content bg-base-100 px-5 py-3 hover:bg-base-300"
            @click="next"
          >
            下一張 →
          </button>
        </div>
      </section>

      <!-- 手動輸入 -->
      <form
        v-if="!result"
        class="mt-6 flex flex-col gap-4 border-2 border-base-content bg-base-100 p-4"
        @submit.prevent="verifyManual"
      >
        <SectionLabel>Manual / 手動輸入</SectionLabel>
        <div class="grid gap-3 md:grid-cols-3">
          <input
            :value="manual.serial"
            type="text"
            maxlength="14"
            @input="onManualSerialInput"
            autocomplete="off"
            placeholder="序號 ABCD-EFGH-JKLM"
            class="input w-full rounded-none border-2 border-base-content bg-base-200 font-mono uppercase focus:border-primary focus:outline-none"
          />
          <input
            v-model.trim="manual.studentId"
            type="text"
            inputmode="numeric"
            maxlength="9"
            placeholder="學號"
            class="input w-full rounded-none border-2 border-base-content bg-base-200 font-mono focus:border-primary focus:outline-none"
          />
          <input
            v-model.trim="manual.name"
            type="text"
            autocomplete="off"
            placeholder="姓名"
            class="input w-full rounded-none border-2 border-base-content bg-base-200 focus:border-primary focus:outline-none"
          />
        </div>
        <button
          type="submit"
          class="self-start border-2 border-base-content bg-secondary px-6 py-2 font-mono text-xs font-black uppercase tracking-widest text-secondary-content hover:bg-tku-green-dark"
          :disabled="verifying"
        >
          {{ verifying ? '核對中…' : '核對 →' }}
        </button>
      </form>
    </div>
  </div>
</template>
