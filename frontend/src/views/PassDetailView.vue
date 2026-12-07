<script setup lang="ts">
import { computed } from 'vue'
import SectionLabel from '@/components/SectionLabel.vue'
import TicketPass from '@/components/TicketPass.vue'
import ActionButton from '@/components/ActionButton.vue'
import { EVENT } from '@/event'
import { usePassVerificationStore } from '@/stores/passVerification'

/**
 * QRCode 授权码页：/pass/:passId（受 verifiedOnly 守卫保护，資料來自 /pass 查詢結果）
 */
const { passId } = defineProps<{ passId: string }>()
const order = computed(() => usePassVerificationStore().get(passId))
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 md:px-8">
    <!-- HERO — 左 8 欄標題 ／ 右 4 欄領票資訊 -->
    <section class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
      <div class="py-10 md:col-span-8 md:py-14 md:pr-8">
        <SectionLabel tone="muted">Authorization Code</SectionLabel>
        <h1 class="mt-3 text-5xl leading-none font-black tracking-tight md:text-7xl">你的入場憑證</h1>
        <p class="mt-5 max-w-md text-base leading-relaxed text-base-content/70">
          領票時請攜帶{{ EVENT.bring.join('、') }}。
        </p>
      </div>
      <dl
        class="grid grid-cols-2 border-t-2 border-base-content md:col-span-4 md:grid-cols-1 md:content-end md:border-t-0 md:border-l-2"
      >
        <div class="py-6 pr-4 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">領票日期（每日）</dt>
          <dd class="mt-1 font-mono text-xl font-black tabular-nums">
            {{ EVENT.pickup.from }} — {{ EVENT.pickup.to }}
          </dd>
          <dd
            v-for="slot in EVENT.pickup.slots"
            :key="slot"
            class="font-mono text-xs text-base-content/60 tabular-nums"
          >
            {{ slot }}
          </dd>
        </div>
        <div class="border-l-2 border-base-content py-6 pl-4 md:border-t-2 md:border-l-0 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">領票地點</dt>
          <dd class="mt-1 text-xl font-black">{{ EVENT.pickup.place }}</dd>
          <dd class="font-mono text-xs text-base-content/60">{{ EVENT.pickup.room }}</dd>
        </div>
      </dl>
    </section>

    <TicketPass v-if="order" :order="order" />

    <!-- 動作列：放在右 8 欄，按鈕靠右 -->
    <div class="mb-10 grid grid-cols-1 border-b-2 border-base-content md:mb-14 md:grid-cols-12">
      <nav
        class="flex flex-wrap justify-end gap-3 py-8 md:col-span-8 md:col-start-5 md:border-l-2 md:border-base-content md:pl-6"
      >
        <ActionButton to="/pass" variant="neutral">重新查詢</ActionButton>
        <ActionButton to="/" variant="neutral">回首頁</ActionButton>
      </nav>
    </div>
  </div>
</template>
