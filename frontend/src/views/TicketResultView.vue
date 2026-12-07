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
    <!-- HERO — 左 8 欄標題 ／ 右 4 欄提醒 -->
    <section class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
      <div class="py-10 md:col-span-8 md:py-14 md:pr-8">
        <SectionLabel tone="success">✓ Order Confirmed</SectionLabel>
        <h1 class="mt-3 text-5xl leading-none font-black tracking-tight md:text-7xl">索票成功</h1>
        <p class="mt-5 max-w-md text-base leading-relaxed text-base-content/70">
          請記下<strong class="text-base-content">序號</strong>，之後以「序號＋學號＋姓名」即可查詢。領票時出示 QRCode 並核對學生證。
        </p>
      </div>
      <dl
        class="border-t-2 border-base-content md:col-span-4 md:flex md:flex-col md:justify-end md:border-t-0 md:border-l-2"
      >
        <div class="py-6 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">提醒</dt>
          <dd class="mt-1 text-xl font-black">截圖保存這一頁</dd>
          <dd class="mt-1 text-xs text-base-content/60">領票時需出示購票訂單資訊</dd>
        </div>
      </dl>
    </section>

    <TicketPass v-if="order" :order="order" />
    <div v-else class="border-b-2 border-base-content py-8">
      <p class="border-l-4 border-warning py-1 pl-4 text-sm font-bold text-warning">
        找不到 {{ formatSerial(passId) }} 的資料，請至「查詢我的票」以序號＋學號＋姓名查詢
      </p>
    </div>

    <!-- 動作列：放在右 8 欄，按鈕靠右 -->
    <div class="mb-10 grid grid-cols-1 border-b-2 border-base-content md:mb-14 md:grid-cols-12">
      <nav
        class="flex flex-wrap justify-end gap-3 py-8 md:col-span-8 md:col-start-5 md:border-l-2 md:border-base-content md:pl-6"
      >
        <ActionButton to="/pass" variant="neutral">查詢我的票</ActionButton>
        <ActionButton to="/" variant="neutral">回首頁</ActionButton>
      </nav>
    </div>
  </div>
</template>
