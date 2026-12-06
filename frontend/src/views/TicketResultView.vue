<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import TicketPass from '@/components/TicketPass.vue'
import { formatSerial } from '@/api'
import { usePassVerificationStore } from '@/stores/passVerification'

/**
 * 索票成功页：/ticket/:passId（訂單資料來自索票時存下的紀錄）
 */
const { passId } = defineProps<{ passId: string }>()
const order = computed(() => usePassVerificationStore().get(passId))
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-10 md:px-8 md:py-16">
    <header class="border-b-2 border-base-content pb-6">
      <SectionLabel tone="success">✓ Order Confirmed</SectionLabel>
      <h1 class="mt-2 font-serif text-4xl font-black tracking-wide md:text-5xl">索票成功</h1>
      <p class="mt-2 font-mono text-xs text-base-content/65">
        請記下<strong>序號</strong>，之後以「序號＋學號＋姓名」即可查詢；領票時出示 QRCode 並核對學生證正本
      </p>
    </header>

    <div v-if="order" class="mt-8">
      <TicketPass :order="order" />
    </div>
    <p
      v-else
      class="mt-8 border-2 border-warning bg-warning/10 px-4 py-3 font-mono text-xs font-bold text-warning"
    >
      找不到 {{ formatSerial(passId) }} 的資料，請至「查詢我的票」以序號＋學號＋姓名查詢
    </p>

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
