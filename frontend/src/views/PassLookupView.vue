<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import FormRow from '@/components/FormRow.vue'
import ActionButton from '@/components/ActionButton.vue'
import { api, ApiError, formatSerial, formatSerialInput, isSerial, normalizeSerial } from '@/api'
import { usePassVerificationStore } from '@/stores/passVerification'
import { EVENT } from '@/event'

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

/** 文字輸入框：直角、透明底、粗框，聚焦時框線轉紅（與索票頁相同） */
const inputClass =
  'w-full border-2 border-base-content bg-transparent px-4 py-3 text-xl font-bold outline-none transition-colors placeholder:font-normal placeholder:text-base-content/30 focus:border-primary'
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
  <div class="mx-auto max-w-7xl px-4 md:px-8">
    <!-- ============================================================
         HERO — 左 8 欄標題 ／ 右 4 欄說明（與首頁同一組直線）
         ============================================================ -->
    <section class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
      <div class="py-10 md:col-span-8 md:py-14 md:pr-8">
        <SectionLabel tone="muted">My Pass</SectionLabel>
        <h1 class="mt-3 text-5xl leading-none font-black tracking-tight md:text-7xl">
          查詢我的票
        </h1>
        <p class="mt-5 max-w-md text-base leading-relaxed text-base-content/70">
          輸入索票成功時取得的序號，以及學號與姓名。核對通過後即可查看訂單狀態，並呼叫 QRCode 授權碼。
        </p>
      </div>
      <dl
        class="grid grid-cols-2 border-t-2 border-base-content md:col-span-4 md:grid-cols-1 md:content-end md:border-t-0 md:border-l-2"
      >
        <div class="py-6 pr-4 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">序號格式</dt>
          <dd class="mt-1 font-mono text-xl font-black tracking-wider">XXXX-XXXX-XXXX</dd>
          <dd class="mt-1 text-xs text-base-content/60">12 碼英文字母與數字</dd>
        </div>
        <div class="border-l-2 border-base-content py-6 pl-4 md:border-t-2 md:border-l-0 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">領票</dt>
          <dd class="mt-1 font-mono text-xl font-black tabular-nums">
            {{ EVENT.pickup.from }} — {{ EVENT.pickup.to }}
          </dd>
          <dd class="mt-1 text-xs text-base-content/60">{{ EVENT.pickup.place }}</dd>
        </div>
      </dl>
    </section>

    <form @submit.prevent="lookup">
      <FormRow index="01" en="Serial" zh="序號" for="pass-serial">
        <input
          id="pass-serial"
          :value="serialInput"
          type="text"
          inputmode="text"
          maxlength="14"
          autocomplete="off"
          placeholder="ABCD-EFGH-JKLM"
          :class="[inputClass, 'font-mono tracking-widest uppercase']"
          @input="onSerialInput"
        />
      </FormRow>

      <FormRow index="02" en="Student ID" zh="學號" for="pass-student-id">
        <input
          id="pass-student-id"
          v-model.trim="studentIdInput"
          type="text"
          inputmode="numeric"
          maxlength="9"
          autocomplete="off"
          placeholder="412345678"
          :class="[inputClass, 'font-mono tracking-widest']"
        />
      </FormRow>

      <FormRow index="03" en="Name" zh="姓名" for="pass-name">
        <input
          id="pass-name"
          v-model.trim="nameInput"
          type="text"
          autocomplete="off"
          placeholder="王小明"
          :class="inputClass"
        />
      </FormRow>

      <!-- 送出列：提示與按鈕放在右 8 欄，按鈕靠右 -->
      <div class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
        <div
          class="flex flex-col gap-4 py-8 md:col-start-5 md:col-span-8 md:border-l-2 md:border-base-content md:pl-6"
        >
          <!-- 被守卫拦下时的提示 -->
          <p v-if="deniedId" class="border-l-4 border-warning py-1 pl-4 text-sm font-bold text-warning">
            請先完成核對，才能查看 {{ formatSerial(deniedId) }} 的授權碼
          </p>
          <p v-if="errorMsg" role="alert" class="border-l-4 border-error py-1 pl-4 text-sm font-bold text-error">
            {{ errorMsg }}
          </p>
          <div class="flex justify-end">
            <ActionButton type="submit" variant="neutral" size="lg" :disabled="searching">
              {{ searching ? '核對中…' : '查詢' }}
            </ActionButton>
          </div>
        </div>
      </div>
    </form>
  </div>
</template>
