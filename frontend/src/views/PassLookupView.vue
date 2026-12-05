<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import { usePassVerificationStore } from '@/stores/passVerification'

/**
 * ② 查询页：搜尋並呼叫 QRCode 授權碼
 * TODO: backend 就绪后改为 POST /api/pass/verify（PASS ID 或 学号+姓名），
 *       验证通过返回 passId；目前为占位 mock（任何非空 PASS ID 均放行）。
 */
const router = useRouter()
const route = useRoute()
const passStore = usePassVerificationStore()

const mode = ref<'passId' | 'student'>('passId')
const passIdInput = ref('')
const studentIdInput = ref('')
const nameInput = ref('')
const searching = ref(false)
const errorMsg = ref('')

// 从 /pass/:passId 被守卫踢回来时的提示
const deniedId = typeof route.query.denied === 'string' ? route.query.denied : ''

async function lookup() {
  errorMsg.value = ''
  searching.value = true
  try {
    // --- mock：模拟后端核对 ---
    await new Promise((r) => setTimeout(r, 400))

    let passId = ''
    if (mode.value === 'passId') {
      passId = passIdInput.value.trim().toUpperCase()
      if (!passId) {
        errorMsg.value = '請輸入憑證號碼（例如：1F-0001）'
        return
      }
    } else {
      if (!studentIdInput.value.trim() || !nameInput.value.trim()) {
        errorMsg.value = '請輸入學號與姓名'
        return
      }
      // TODO: 真实场景由后端以 学号+姓名 反查 passId
      passId = `MOCK-${studentIdInput.value.trim()}`
    }

    passStore.markVerified(passId)
    router.push({ name: 'pass-detail', params: { passId } })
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
        核對通過後即可呼叫你的 QRCode 授權碼
      </p>
    </header>

    <!-- 查询方式切换：Swiss 分段编号 -->
    <div class="mt-8 grid grid-cols-2 border-2 border-base-content font-mono text-xs font-black uppercase tracking-widest">
      <button
        type="button"
        class="px-4 py-3 transition-colors"
        :class="mode === 'passId' ? 'bg-base-content text-base-100' : 'bg-base-100 hover:bg-base-300'"
        @click="mode = 'passId'"
      >
        A — 憑證號碼
      </button>
      <button
        type="button"
        class="border-l-2 border-base-content px-4 py-3 transition-colors"
        :class="mode === 'student' ? 'bg-base-content text-base-100' : 'bg-base-100 hover:bg-base-300'"
        @click="mode = 'student'"
      >
        B — 學號＋姓名
      </button>
    </div>

    <form class="mt-6 flex flex-col gap-6" @submit.prevent="lookup">
      <template v-if="mode === 'passId'">
        <label class="flex flex-col gap-2">
          <SectionLabel>Pass ID / 憑證號碼</SectionLabel>
          <input
            v-model="passIdInput"
            type="text"
            placeholder="例如：1F-0001"
            class="input w-full border-2 border-base-content bg-base-100 font-mono uppercase focus:border-primary focus:outline-none"
          />
        </label>
      </template>

      <template v-else>
        <label class="flex flex-col gap-2">
          <SectionLabel>Student ID / 學號</SectionLabel>
          <input
            v-model.trim="studentIdInput"
            type="text"
            inputmode="numeric"
            maxlength="9"
            placeholder="例如：411650123"
            class="input w-full border-2 border-base-content bg-base-100 font-mono focus:border-primary focus:outline-none"
          />
        </label>
        <label class="flex flex-col gap-2">
          <SectionLabel>Name / 姓名</SectionLabel>
          <input
            v-model.trim="nameInput"
            type="text"
            placeholder="例如：王小明"
            class="input w-full border-2 border-base-content bg-base-100 focus:border-primary focus:outline-none"
          />
        </label>
      </template>

      <!-- 被守卫拦下时的提示 -->
      <p
        v-if="deniedId"
        class="border-2 border-warning bg-warning/10 px-4 py-3 font-mono text-xs font-bold text-warning"
      >
        請先完成核對，才能查看 {{ deniedId }} 的授權碼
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
