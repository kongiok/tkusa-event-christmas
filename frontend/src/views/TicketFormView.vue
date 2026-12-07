<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import { api, ApiError, newRequestId, type Floor, type Stock } from '@/api'
import { usePassVerificationStore } from '@/stores/passVerification'
import { EVENT, priceOf } from '@/event'

/**
 * ① 索票页：填写資訊並搶票（POST /api/orders）
 */
const router = useRouter()
const passStore = usePassVerificationStore()

interface TicketForm {
  studentId: string
  name: string
  seat: Floor
  qty: number
}

const form = reactive<TicketForm>({
  studentId: '',
  name: '',
  seat: '1F',
  qty: 1,
})
const submitting = ref(false)
const errorMsg = ref('')
const stock = ref<Stock | null>(null)

const saleNotice = computed(() => {
  if (!stock.value) return ''
  if (stock.value.status === 'closed') return '索票已截止'
  if (stock.value.status === 'pending') return '尚未開放索票'
  if (stock.value.openAt && stock.value.openAt > Date.now()) {
    return `將於 ${new Date(stock.value.openAt).toLocaleString('zh-TW')} 開放索票`
  }
  return ''
})

function leftOf(floor: Floor) {
  const f = stock.value?.floors[floor]
  return f ? `剩 ${f.left}` : ''
}

onMounted(async () => {
  stock.value = await api.stock().catch(() => null)
})

// 同一次送出重試時沿用 requestId，後端會回傳同一筆訂單而不會重複下單；表單內容改變就換新的
let requestId: string | null = null
watch(form, () => {
  requestId = null
})

async function submit() {
  errorMsg.value = ''
  if (!/^\d{9}$/.test(form.studentId.trim())) {
    errorMsg.value = '請輸入 9 位數學號'
    return
  }
  if (!form.name.trim()) {
    errorMsg.value = '請輸入姓名'
    return
  }

  submitting.value = true
  requestId ??= newRequestId()
  try {
    const order = await api.placeOrder({
      studentId: form.studentId.trim(),
      name: form.name.trim(),
      floor: form.seat,
      qty: form.qty,
      requestId,
    })
    requestId = null
    passStore.remember(order)
    router.push({ name: 'ticket-result', params: { passId: order.serial } })
  } catch (err) {
    errorMsg.value = err instanceof ApiError ? err.message : '系統錯誤，請稍後再試'
    // 連線中斷或系統忙碌時保留 requestId，重新送出不會重複下單
    if (!(err instanceof ApiError) || !['NETWORK', 'RETRY', 'PROCESSING'].includes(err.code)) requestId = null
    if (err instanceof ApiError && err.code === 'SOLD_OUT') {
      stock.value = await api.stock().catch(() => stock.value)
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-10 md:px-8 md:py-16">
    <!-- 页头：编号 + 大标题 -->
    <header class="border-b-2 border-base-content pb-6">
      <SectionLabel>01 — Get Ticket / 線上索票</SectionLabel>
      <h1 class="mt-2 font-serif text-4xl font-black tracking-wide md:text-5xl">索票表單</h1>
      <p class="mt-2 font-mono text-xs text-base-content/65">
        每組學號累計最多 4 張 · 領票時付款並核對學生證 · 會員（{{ EVENT.membership }}）享優惠價
      </p>
    </header>

    <form class="mt-8 flex flex-col gap-6" @submit.prevent="submit">
      <!-- 学号 -->
      <label class="flex flex-col gap-2">
        <SectionLabel>A — Student ID / 學號</SectionLabel>
        <input
          v-model.trim="form.studentId"
          type="text"
          inputmode="numeric"
          maxlength="9"
          placeholder="例如：412345678"
          class="input w-full border-2 border-base-content bg-base-100 font-mono focus:border-primary focus:outline-none"
        />
      </label>

      <!-- 姓名 -->
      <label class="flex flex-col gap-2">
        <SectionLabel>B — Name / 姓名</SectionLabel>
        <input
          v-model.trim="form.name"
          type="text"
          placeholder="例如：王小明"
          class="input w-full border-2 border-base-content bg-base-100 focus:border-primary focus:outline-none"
        />
      </label>

      <!-- 票种 -->
      <fieldset class="flex flex-col gap-2">
        <legend class="mb-2">
          <SectionLabel>C — Ticket Type / 票種</SectionLabel>
        </legend>
        <div class="grid grid-cols-2 gap-4">
          <label
            class="flex cursor-pointer items-center justify-between border-2 border-base-content bg-base-100 px-5 py-4 transition-colors has-checked:bg-secondary has-checked:text-secondary-content"
          >
            <span class="font-mono text-sm font-black uppercase">
              1F 一樓 <span class="text-xs font-bold opacity-70">{{ leftOf('1F') }}</span>
              <span class="block text-xs font-bold normal-case opacity-70">
                會員 {{ priceOf('1F').member }} · 一般 {{ priceOf('1F').general }}
              </span>
            </span>
            <input v-model="form.seat" type="radio" name="seat" value="1F" class="radio radio-sm radio-error" />
          </label>
          <label
            class="flex cursor-pointer items-center justify-between border-2 border-base-content bg-base-100 px-5 py-4 transition-colors has-checked:bg-secondary has-checked:text-secondary-content"
          >
            <span class="font-mono text-sm font-black uppercase">
              2F 二樓 <span class="text-xs font-bold opacity-70">{{ leftOf('2F') }}</span>
              <span class="block text-xs font-bold normal-case opacity-70">
                會員 {{ priceOf('2F').member }} · 一般 {{ priceOf('2F').general }}
              </span>
            </span>
            <input v-model="form.seat" type="radio" name="seat" value="2F" class="radio radio-sm radio-error" />
          </label>
        </div>
      </fieldset>

      <!-- 张数 -->
      <label class="flex flex-col gap-2">
        <SectionLabel>D — Quantity / 張數</SectionLabel>
        <select
          v-model.number="form.qty"
          class="select w-full border-2 border-base-content bg-base-100 font-mono focus:border-primary focus:outline-none"
        >
          <option v-for="n in 4" :key="n" :value="n">{{ n }} 張</option>
        </select>
      </label>

      <p
        v-if="saleNotice"
        class="border-2 border-warning bg-warning/10 px-4 py-3 font-mono text-xs font-bold text-warning"
      >
        {{ saleNotice }}
      </p>

      <!-- 错误提示 -->
      <p
        v-if="errorMsg"
        role="alert"
        class="border-2 border-error bg-error/10 px-4 py-3 font-mono text-xs font-bold text-error"
      >
        {{ errorMsg }}
      </p>

      <!-- 送出 -->
      <button
        type="submit"
        class="btn h-auto rounded-none border-2 border-base-content bg-primary px-8 py-4 font-mono text-sm font-black uppercase tracking-[0.2em] text-primary-content hover:bg-tku-red-dark"
        :disabled="submitting"
      >
        {{ submitting ? '搶票中…' : '確認索票 →' }}
      </button>
    </form>
  </div>
</template>
