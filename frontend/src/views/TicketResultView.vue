<script setup lang="ts">
import { computed } from 'vue'
import SectionLabel from '@/components/SectionLabel.vue'
import TicketPass from '@/components/TicketPass.vue'
import ActionButton from '@/components/ActionButton.vue'
import { formatSerial } from '@/api'
import { usePassVerificationStore } from '@/stores/passVerification'

/**
 * 索票成功页：/ticket/:passId（訂單資料來自索票時存下的紀錄）
 */
const { passId } = defineProps<{ passId: string }>()
const order = computed(() => usePassVerificationStore().get(passId))
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 md:px-8">
    <!-- HERO — 壓縮成一小段，讓整張票一個畫面就截得完 -->
    <section class="border-b-2 border-base-content py-5 md:py-6">
      <SectionLabel tone="success">✓ Order Confirmed</SectionLabel>
      <h1 class="mt-1 text-3xl leading-tight font-black tracking-tight md:text-4xl">
        索票成功<span class="ml-3 align-middle text-sm font-bold tracking-normal text-base-content/60"
          >請截圖保存此畫面</span
        >
      </h1>
      <p class="mt-1 text-xs leading-relaxed text-base-content/60 md:text-sm">
        之後以「序號＋學號＋姓名」查詢；領票時出示 QRCode 並核對學生證。
      </p>
    </section>

    <TicketPass v-if="order" :order="order" compact />
    <div v-else class="border-b-2 border-base-content py-8">
      <p class="border-l-4 border-warning py-1 pl-4 text-sm font-bold text-warning">
        找不到 {{ formatSerial(passId) }} 的資料，請至「查詢我的票」以序號＋學號＋姓名查詢
      </p>
    </div>

    <!-- 動作列：放在右 8 欄，按鈕靠右 -->
    <div class="mb-10 grid grid-cols-1 border-b-2 border-base-content md:mb-14 md:grid-cols-12">
      <nav
        class="flex flex-wrap justify-end gap-3 py-5 md:col-span-8 md:col-start-5 md:border-l-2 md:border-base-content md:pl-6"
      >
        <ActionButton to="/pass" variant="neutral">查詢我的票</ActionButton>
        <ActionButton to="/" variant="neutral">回首頁</ActionButton>
      </nav>
    </div>
  </div>
</template>
