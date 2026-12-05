<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import { useAdminStore } from '@/stores/admin'

/**
 * ③ Admin 登入页（独立 layout：无全站 header / footer）
 */
const router = useRouter()
const route = useRoute()
const admin = useAdminStore()

const password = ref('')
const errorMsg = ref('')

function login() {
  if (admin.login(password.value)) {
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/admin/console'
    router.push(redirect)
  } else {
    errorMsg.value = 'ACCESS DENIED — 密碼錯誤'
  }
}
</script>

<template>
  <div class="grid min-h-screen place-items-center bg-base-200 px-4">
    <div class="w-full max-w-md">
      <!-- Swiss 排字页头 -->
      <div class="border-b-2 border-base-content pb-4">
        <SectionLabel class="block tracking-[0.4em]">Restricted Area / 管理後台</SectionLabel>
        <h1 class="mt-2 font-mono text-2xl font-black uppercase tracking-widest">
          Admin System Login
        </h1>
      </div>

      <form class="retro-card mt-6 flex flex-col gap-5 p-8" @submit.prevent="login">
        <label class="flex flex-col gap-2">
          <SectionLabel>Password / 密碼</SectionLabel>
          <input
            v-model="password"
            type="password"
            placeholder="••••••••"
            autofocus
            class="input w-full rounded-none border-2 border-base-content bg-base-200 text-center font-mono focus:border-primary focus:outline-none"
          />
        </label>

        <p
          v-if="errorMsg"
          role="alert"
          class="border-2 border-error bg-error/10 px-4 py-2.5 text-center font-mono text-xs font-black uppercase tracking-widest text-error"
        >
          {{ errorMsg }}
        </p>

        <button
          type="submit"
          class="btn h-auto rounded-none border-2 border-base-content bg-primary px-6 py-3.5 font-mono text-sm font-black uppercase tracking-[0.2em] text-primary-content hover:bg-tku-red-dark"
        >
          Access System →
        </button>
      </form>

      <p class="mt-6 text-center font-mono text-[10px] uppercase tracking-widest text-base-content/50">
        TKUSA · Internal Use Only
      </p>
    </div>
  </div>
</template>
