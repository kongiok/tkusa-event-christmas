<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import FormRow from '@/components/FormRow.vue'
import ActionButton from '@/components/ActionButton.vue'
import { api, ApiError, newRequestId, type Floor, type Stock } from '@/api'
import { usePassVerificationStore } from '@/stores/passVerification'
import { EVENT } from '@/event'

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

/** 文字輸入框：直角、透明底、粗框，聚焦時框線轉紅 */
const inputClass =
  'w-full border-2 border-base-content bg-transparent px-4 py-3 text-xl font-bold outline-none transition-colors placeholder:font-normal placeholder:text-base-content/30 focus:border-primary'

/** 選項方塊：選中時填 neutral 實心，與按鈕的 hover 色一致 */
const optionClass =
  'flex cursor-pointer border-2 border-base-content transition-colors hover:bg-base-content/5 has-checked:border-neutral has-checked:bg-neutral has-checked:text-neutral-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary'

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
  <div class="mx-auto max-w-7xl px-4 md:px-8">
    <!-- ============================================================
         HERO — 左 8 欄標題 ／ 右 4 欄領票資訊（與首頁同一組直線）
         ============================================================ -->
    <section class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
      <div class="py-10 md:col-span-8 md:py-14 md:pr-8">
        <SectionLabel tone="muted">Get Ticket</SectionLabel>
        <h1 class="mt-3 text-5xl leading-none font-black tracking-tight md:text-7xl">
          索票
        </h1>
        <p class="mt-5 max-w-md text-base leading-relaxed text-base-content/70">
          每組學號累計最多 4 張。領票時付款並核對學生證，會員（{{ EVENT.membership }}）享優惠價。
        </p>
      </div>
      <dl
        class="grid grid-cols-2 border-t-2 border-base-content md:col-span-4 md:grid-cols-1 md:content-end md:border-t-0 md:border-l-2"
      >
        <div class="py-6 pr-4 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">領票日期</dt>
          <dd class="mt-1 font-mono text-2xl font-black tabular-nums">
            {{ EVENT.pickup.from }} — {{ EVENT.pickup.to }}
          </dd>
        </div>
        <div class="border-l-2 border-base-content py-6 pl-4 md:border-t-2 md:border-l-0 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">領票地點</dt>
          <dd class="mt-1 text-xl font-black">{{ EVENT.pickup.place }}</dd>
        </div>
      </dl>
    </section>

    <form @submit.prevent="submit">
      <FormRow index="01" en="Student ID" zh="學號" for="ticket-student-id">
        <input
          id="ticket-student-id"
          v-model.trim="form.studentId"
          type="text"
          inputmode="numeric"
          maxlength="9"
          autocomplete="off"
          placeholder="412345678"
          :class="[inputClass, 'font-mono tracking-widest']"
        />
      </FormRow>

      <FormRow index="02" en="Name" zh="姓名" for="ticket-name">
        <input
          id="ticket-name"
          v-model.trim="form.name"
          type="text"
          autocomplete="name"
          placeholder="王小明"
          :class="inputClass"
        />
      </FormRow>

      <FormRow index="03" en="Ticket Type" zh="票種" group>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label v-for="p in EVENT.prices" :key="p.floor" :class="[optionClass, 'flex-col p-5']">
            <input v-model="form.seat" type="radio" name="seat" :value="p.floor" class="sr-only" />
            <span class="flex items-baseline gap-2">
              <span class="font-mono text-3xl font-black">{{ p.floor }}</span>
              <span class="text-lg font-black">{{ p.kind }}</span>
              <span class="ml-auto font-mono text-xs font-bold opacity-70">{{ leftOf(p.floor) }}</span>
            </span>
            <span class="mt-4 flex gap-6 text-xs font-bold opacity-80">
              <span>
                會員 <span class="font-mono text-base font-black tabular-nums">{{ p.member }}</span>
              </span>
              <span>
                一般 <span class="font-mono text-base font-black tabular-nums">{{ p.general }}</span>
              </span>
            </span>
          </label>
        </div>
      </FormRow>

      <FormRow index="04" en="Quantity" zh="張數" group>
        <div class="grid grid-cols-4 gap-3">
          <label v-for="n in 4" :key="n" :class="[optionClass, 'items-center justify-center py-3']">
            <input v-model.number="form.qty" type="radio" name="qty" :value="n" class="sr-only" />
            <span class="font-mono text-2xl font-black">{{ n }}</span>
          </label>
        </div>
      </FormRow>

      <!-- 送出列：提示與按鈕放在右 8 欄，按鈕靠右 -->
      <div class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
        <div
          class="flex flex-col gap-4 py-8 md:col-start-5 md:col-span-8 md:border-l-2 md:border-base-content md:pl-6"
        >
          <p v-if="saleNotice" class="border-l-4 border-warning py-1 pl-4 text-sm font-bold text-warning">
            {{ saleNotice }}
          </p>
          <p v-if="errorMsg" role="alert" class="border-l-4 border-error py-1 pl-4 text-sm font-bold text-error">
            {{ errorMsg }}
          </p>
          <div class="flex justify-end">
            <ActionButton type="submit" variant="cta" size="lg" :disabled="submitting">
              {{ submitting ? '搶票中…' : '確認索票' }}
            </ActionButton>
          </div>
        </div>
      </div>
    </form>
  </div>
</template>
