<script setup lang="ts">
import { computed } from 'vue'
import SectionLabel from '@/components/SectionLabel.vue'
import TicketPass from '@/components/TicketPass.vue'
import ActionButton from '@/components/ActionButton.vue'
import { EVENT, PICKUP_SUMMARY } from '@/event'
import { usePassVerificationStore } from '@/stores/passVerification'

/**
 * QRCode 授权码页：/pass/:passId（受 verifiedOnly 守卫保护，資料來自 /pass 查詢結果）
 */
const { passId } = defineProps<{ passId: string }>()
const order = computed(() => usePassVerificationStore().get(passId))
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 md:px-8">
    <!-- HERO — 壓縮成一小段，讓整張票一個畫面就截得完 -->
    <section class="border-b-2 border-base-content py-5 md:py-6">
      <SectionLabel tone="muted">Authorization Code</SectionLabel>
      <h1 class="mt-1 text-3xl leading-tight font-black tracking-tight md:text-4xl">你的入場憑證</h1>
      <p class="mt-1 text-xs leading-relaxed text-base-content/60 md:text-sm">
        {{ PICKUP_SUMMARY }}｜請攜帶{{ EVENT.bring.join('、') }}
      </p>
    </section>

    <TicketPass v-if="order" :order="order" compact />

    <!-- 動作列：放在右 8 欄，按鈕靠右 -->
    <div class="mb-10 grid grid-cols-1 border-b-2 border-base-content md:mb-14 md:grid-cols-12">
      <nav
        class="flex flex-wrap justify-end gap-3 py-5 md:col-span-8 md:col-start-5 md:border-l-2 md:border-base-content md:pl-6"
      >
        <ActionButton to="/pass" variant="neutral">重新查詢</ActionButton>
        <ActionButton to="/" variant="neutral">回首頁</ActionButton>
      </nav>
    </div>
  </div>
</template>
