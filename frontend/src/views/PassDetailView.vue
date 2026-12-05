<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import TicketPass from '@/components/TicketPass.vue'

/**
 * QRCode 授权码页：/pass/:passId（受 verifiedOnly 守卫保护）
 * TODO: 从后端 GET /api/orders/:passId 拉取真实订单数据。
 */
const props = defineProps<{ passId: string }>()
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-10 md:px-8 md:py-16">
    <header class="border-b-2 border-base-content pb-6">
      <SectionLabel>Authorization Code</SectionLabel>
      <h1 class="mt-2 font-serif text-4xl font-black tracking-wide md:text-5xl">你的入場憑證</h1>
      <p class="mt-2 font-mono text-xs text-base-content/65">
        領票時間 12.07—12.11 ｜ 地點 SG203（學生會會辦）｜ 請攜帶學生證正本
      </p>
    </header>

    <div class="mt-8">
      <!-- TODO: 接入后端数据后传入真实订单字段 -->
      <TicketPass :pass-id="props.passId" />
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
