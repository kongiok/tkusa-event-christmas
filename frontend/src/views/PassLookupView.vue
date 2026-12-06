<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import { api, ApiError, formatSerial, formatSerialInput, isSerial, normalizeSerial } from '@/api'
import { usePassVerificationStore } from '@/stores/passVerification'

/**
 * ② 查询页：以序號＋學號＋姓名查詢（POST /api/pass/lookup），通過後呼叫 QRCode 授權碼
 */
const router = useRouter()
const route = useRoute()
const passStore = usePassVerificationStore()

const serialInput = ref('')
const studentIdInput = ref('')

function onSerialInput(event: Event) {
  const el = event.target as HTMLInputElement
  serialInput.value = formatSerialInput(el.value)
  el.value = serialInput.value
}
const nameInput = ref('')
const searching = ref(false)
const errorMsg = ref('')

// 从 /pass/:passId 被守卫踢回来时的提示
const deniedId = typeof route.query.denied === 'string' ? route.query.denied : ''

async function lookup() {
  errorMsg.value = ''
  const serial = normalizeSerial(serialInput.value)
  const studentId = studentIdInput.value.trim()
  const name = nameInput.value.trim()
  if (!isSerial(serial)) {
    errorMsg.value = '請輸入 12 碼序號（英文字母與數字，可含連字號）'
    return
  }
  if (!/^\d{9}$/.test(studentId)) {
    errorMsg.value = '請輸入 9 位數學號'
    return
  }
  if (!name) {
    errorMsg.value = '請輸入姓名'
    return
  }

  searching.value = true
  try {
    const order = await api.lookup({ serial, studentId, name })
    passStore.remember(order)
    router.push({ name: 'pass-detail', params: { passId: order.serial } })
  } catch (err) {
    errorMsg.value = err instanceof ApiError ? err.message : '系統錯誤，請稍後再試'
  } finally {
    searching.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-10 md:px-8 md:py-16">
    <header class="border-b-2 border-base-content pb-6">
      <SectionLabel>02 — My Pass / 查詢</SectionLabel>
      <h1 class="mt-2 font-serif text-4xl font-black tracking-wide md:text-5xl">查詢我的票</h1>
      <p class="mt-2 font-mono text-xs text-base-content/65">
        輸入索票成功時取得的序號，以及學號與姓名，核對通過後即可查看訂單狀態並呼叫 QRCode 授權碼
      </p>
    </header>

    <form class="mt-8 flex flex-col gap-6" @submit.prevent="lookup">
      <label class="flex flex-col gap-2">
        <SectionLabel>A — Serial / 序號</SectionLabel>
        <input
          :value="serialInput"
          type="text"
          inputmode="text"
          maxlength="14"
          @input="onSerialInput"
          autocomplete="off"
          placeholder="例如：ABCD-EFGH-JKLM"
          class="input w-full border-2 border-base-content bg-base-100 font-mono uppercase focus:border-primary focus:outline-none"
        />
      </label>
      <label class="flex flex-col gap-2">
        <SectionLabel>B — Student ID / 學號</SectionLabel>
        <input
          v-model.trim="studentIdInput"
          type="text"
          inputmode="numeric"
          maxlength="9"
          placeholder="例如：412345678"
          class="input w-full border-2 border-base-content bg-base-100 font-mono focus:border-primary focus:outline-none"
        />
      </label>
      <label class="flex flex-col gap-2">
        <SectionLabel>C — Name / 姓名</SectionLabel>
        <input
          v-model.trim="nameInput"
          type="text"
          autocomplete="off"
          placeholder="例如：王小明"
          class="input w-full border-2 border-base-content bg-base-100 focus:border-primary focus:outline-none"
        />
      </label>

      <!-- 被守卫拦下时的提示 -->
      <p
        v-if="deniedId"
        class="border-2 border-warning bg-warning/10 px-4 py-3 font-mono text-xs font-bold text-warning"
      >
        請先完成核對，才能查看 {{ formatSerial(deniedId) }} 的授權碼
      </p>

      <p
        v-if="errorMsg"
        role="alert"
        class="border-2 border-error bg-error/10 px-4 py-3 font-mono text-xs font-bold text-error"
      >
        {{ errorMsg }}
      </p>

      <button
        type="submit"
        class="btn h-auto rounded-none border-2 border-base-content bg-secondary px-8 py-4 font-mono text-sm font-black uppercase tracking-[0.2em] text-secondary-content hover:bg-tku-green-dark"
        :disabled="searching"
      >
        {{ searching ? '核對中…' : '查詢 →' }}
      </button>
    </form>
  </div>
</template>
