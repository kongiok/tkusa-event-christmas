<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'

/**
 * ① 索票页：填写資訊並搶票
 * TODO: backend (Hono) 就绪后，submit 改为 POST /api/orders，
 *       由后端扣库存、发流水号并返回 passId；目前为占位 mock。
 */
const router = useRouter()

const form = reactive({
  studentId: '',
  name: '',
  seat: '1F',
  qty: 1,
})
const submitting = ref(false)
const errorMsg = ref('')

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
  try {
    // --- mock：模拟后端返回 passId ---
    await new Promise((r) => setTimeout(r, 400))
    const passId = `${form.seat}-${String(Date.now()).slice(-4)}`
    router.push({ name: 'ticket-result', params: { passId } })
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
        限本學期初已繳納學生會費之會員 · 每組學號限索一次 · 核對學生證正本後發票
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
          placeholder="例如：411650123"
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
            <span class="font-mono text-sm font-black uppercase">1F 一樓</span>
            <input v-model="form.seat" type="radio" name="seat" value="1F" class="radio radio-sm radio-error" />
          </label>
          <label
            class="flex cursor-pointer items-center justify-between border-2 border-base-content bg-base-100 px-5 py-4 transition-colors has-checked:bg-secondary has-checked:text-secondary-content"
          >
            <span class="font-mono text-sm font-black uppercase">2F 二樓</span>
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
          <option :value="1">1 張</option>
          <option :value="2">2 張</option>
        </select>
      </label>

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
