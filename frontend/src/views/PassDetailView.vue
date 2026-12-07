<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import TicketPass from '@/components/TicketPass.vue'
import { EVENT, PICKUP_SUMMARY } from '@/event'
import { usePassVerificationStore } from '@/stores/passVerification'

/**
 * QRCode 授权码页：/pass/:passId（受 verifiedOnly 守卫保护，資料來自 /pass 查詢結果）
 */
const { passId } = defineProps<{ passId: string }>()
const order = computed(() => usePassVerificationStore().get(passId))
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-10 md:px-8 md:py-16">
    <header class="border-b-2 border-base-content pb-6">
      <SectionLabel>Authorization Code</SectionLabel>
      <h1 class="mt-2 font-serif text-4xl font-black tracking-wide md:text-5xl">你的入場憑證</h1>
      <p class="mt-2 font-mono text-xs text-base-content/65">
        {{ PICKUP_SUMMARY }} ｜ 請攜帶{{ EVENT.bring.join('、') }}
      </p>
    </header>

    <div v-if="order" class="mt-8">
      <TicketPass :order="order" />
    </div>

    <nav class="mt-8 flex flex-wrap gap-4 font-mono text-xs font-bold uppercase tracking-widest">
      <RouterLink to="/pass" class="border-2 border-base-content bg-base-100 px-5 py-2.5 hover:bg-base-300">
        ← 重新查詢
      </RouterLink>
      <RouterLink to="/" class="border-2 border-base-content bg-base-100 px-5 py-2.5 hover:bg-base-300">
        回首頁
      </RouterLink>
    </nav>
  </div>
</template>
