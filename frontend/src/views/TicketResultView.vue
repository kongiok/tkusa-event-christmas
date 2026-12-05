<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import TicketPass from '@/components/TicketPass.vue'

/**
 * 索票成功页：/ticket/:passId
 * TODO: 从后端 GET /api/orders/:passId 拉取真实订单（姓名、流水号、张数），
 *       目前先以路由参数展示 mock 数据。
 */
const props = defineProps<{ passId: string }>()
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-10 md:px-8 md:py-16">
    <header class="border-b-2 border-base-content pb-6">
      <SectionLabel tone="success">✓ Order Confirmed</SectionLabel>
      <h1 class="mt-2 font-serif text-4xl font-black tracking-wide md:text-5xl">索票成功</h1>
      <p class="mt-2 font-mono text-xs text-base-content/65">
        請截圖或記住你的 PASS ID，領票時出示 QRCode 並核對學生證正本
      </p>
    </header>

    <div class="mt-8">
      <!-- TODO: 接入后端数据后传入真实 serials / name / studentId / seat / qty -->
      <TicketPass :pass-id="props.passId" />
    </div>

    <nav class="mt-8 flex flex-wrap gap-4 font-mono text-xs font-bold uppercase tracking-widest">
      <RouterLink to="/pass" class="border-2 border-base-content bg-base-100 px-5 py-2.5 hover:bg-base-300">
        ← 查詢我的票
      </RouterLink>
      <RouterLink to="/" class="border-2 border-base-content bg-base-100 px-5 py-2.5 hover:bg-base-300">
        回首頁
      </RouterLink>
    </nav>
  </div>
</template>
