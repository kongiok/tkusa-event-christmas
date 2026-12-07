<script setup lang="ts">
import { computed } from 'vue'
import { renderSVG } from 'uqr'
import SectionLabel from './SectionLabel.vue'
import { encodeTicketQr, formatSeat, formatSerial, type Order } from '@/api'

/**
 * TicketPass — 票券 / QRCode 授權碼
 * 用於 /ticket/:passId（索票成功）與 /pass/:passId（查詢結果）
 * QR Code 內容為 序號＋學號＋姓名，現場由管理員掃描後向後端核對
 *
 * 版面沿用 12 欄網格：左 4 欄 QR Code ／ 右 8 欄票券資料表
 *
 * compact：整張票縮進一個畫面，手機、電腦都能一次截圖（索票成功頁、查詢結果頁）：
 * 序號獨佔一列，下方 QR Code 與重點資料並排（手機也並排），保留核發票券時間
 */
const { order, compact = false } = defineProps<{
  order: Order
  compact?: boolean
}>()

// QR 用奶油紙色底、墨色點，與頁面同色（對比足夠掃描）
const qrSvg = computed(() =>
  renderSVG(encodeTicketQr({ serial: order.serial, studentId: order.studentId, name: order.name }), {
    ecc: 'M',
    border: 2,
    whiteColor: '#f7f4ed',
    blackColor: '#2b2b2b',
  }),
)

const badge = computed(() => {
  if (order.status === 'cancelled') return { text: '已取消', class: 'border-base-content/40 text-base-content/50' }
  if (order.checkedInAt) return { text: '已入場', class: 'border-success bg-success text-success-content' }
  if (order.claimedAt) return { text: '已領紙本票', class: 'border-success bg-success text-success-content' }
  return { text: '未領取', class: 'border-primary text-primary' }
})

const formatTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('zh-TW', { hour12: false }) : '—'
</script>

<template>
  <section v-if="compact" class="border-b-2 border-base-content">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-base-content py-4">
      <div class="flex items-baseline gap-3">
        <span class="text-xs font-bold text-base-content/60">序號</span>
        <span class="font-mono text-2xl font-black tracking-wider md:text-3xl">
          {{ formatSerial(order.serial) }}
        </span>
      </div>
      <span class="border-2 px-2 py-0.5 text-xs font-black" :class="badge.class">{{ badge.text }}</span>
    </div>

    <div class="grid grid-cols-[auto_1fr] gap-4 py-4 md:gap-6">
      <!-- eslint-disable vue/no-v-html -- SVG 由 uqr 依本地資料產生，不含使用者可控的標記 -->
      <div
        class="size-36 border-2 border-base-content md:size-44 [&>svg]:h-full [&>svg]:w-full"
        role="img"
        :aria-label="`QRCode 授權碼 ${formatSerial(order.serial)}`"
        v-html="qrSvg"
      />
      <!-- eslint-enable vue/no-v-html -->
      <dl class="grid content-start gap-y-2 text-sm md:gap-y-3 md:text-base">
        <div class="flex items-baseline gap-3">
          <dt class="w-8 shrink-0 text-xs font-bold text-base-content/60">姓名</dt>
          <dd class="font-black">{{ order.name }}</dd>
        </div>
        <div class="flex items-baseline gap-3">
          <dt class="w-8 shrink-0 text-xs font-bold text-base-content/60">學號</dt>
          <dd class="font-mono font-black tabular-nums">{{ order.studentId }}</dd>
        </div>
        <div class="flex items-baseline gap-3">
          <dt class="w-8 shrink-0 text-xs font-bold text-base-content/60">票種</dt>
          <dd class="font-mono font-black">{{ order.floor }} × {{ order.qty }}</dd>
        </div>
        <div v-if="order.seats.length" class="flex items-baseline gap-3">
          <dt class="w-8 shrink-0 text-xs font-bold text-base-content/60">座位</dt>
          <dd class="font-mono text-xs font-bold leading-relaxed md:text-sm">
            <span v-for="seat in order.seats" :key="seat.label" class="block">{{ formatSeat(seat.label) }}</span>
          </dd>
        </div>
        <div class="flex items-baseline gap-3">
          <dt class="w-8 shrink-0 text-xs font-bold text-base-content/60">核發</dt>
          <dd class="font-mono text-xs font-bold tabular-nums md:text-sm">
            {{ order.claimedAt ? formatTime(order.claimedAt) : '尚未核發票券' }}
          </dd>
        </div>
      </dl>
    </div>
  </section>

  <section v-else class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
    <!-- 左：QRCode 授權碼 -->
    <div class="py-8 md:col-span-4 md:pr-6">
      <SectionLabel tone="muted">Authorization QR</SectionLabel>
      <!-- eslint-disable vue/no-v-html -- SVG 由 uqr 依本地資料產生，不含使用者可控的標記 -->
      <div
        class="mt-4 aspect-square w-full max-w-64 border-2 border-base-content [&>svg]:h-full [&>svg]:w-full"
        role="img"
        :aria-label="`QRCode 授權碼 ${formatSerial(order.serial)}`"
        v-html="qrSvg"
      />
      <!-- eslint-enable vue/no-v-html -->
      <p class="mt-3 text-xs leading-relaxed text-base-content/60">
        現場出示此碼，核對學生證後發放紙本票券。
      </p>
    </div>

    <!-- 右：票券資料表 -->
    <dl
      class="divide-y-2 divide-base-content border-t-2 border-base-content md:col-span-8 md:border-t-0 md:border-l-2"
    >
      <div class="grid grid-cols-[6rem_1fr] items-baseline gap-4 py-6 md:px-6">
        <dt class="text-xs font-bold text-base-content/60">序號</dt>
        <dd class="font-mono text-2xl font-black tracking-wider md:text-3xl">
          {{ formatSerial(order.serial) }}
        </dd>
      </div>
      <div class="grid grid-cols-[6rem_1fr] items-center gap-4 py-4 md:px-6">
        <dt class="text-xs font-bold text-base-content/60">狀態</dt>
        <dd>
          <span class="inline-block border-2 px-3 py-0.5 text-sm font-black" :class="badge.class">
            {{ badge.text }}
          </span>
        </dd>
      </div>
      <div class="grid grid-cols-[6rem_1fr] items-baseline gap-4 py-4 md:px-6">
        <dt class="text-xs font-bold text-base-content/60">姓名</dt>
        <dd class="text-lg font-black">{{ order.name }}</dd>
      </div>
      <div class="grid grid-cols-[6rem_1fr] items-baseline gap-4 py-4 md:px-6">
        <dt class="text-xs font-bold text-base-content/60">學號</dt>
        <dd class="font-mono text-lg font-black tabular-nums">{{ order.studentId }}</dd>
      </div>
      <div class="grid grid-cols-[6rem_1fr] items-baseline gap-4 py-4 md:px-6">
        <dt class="text-xs font-bold text-base-content/60">票種</dt>
        <dd class="font-mono text-lg font-black">{{ order.floor }} × {{ order.qty }}</dd>
      </div>
      <div class="grid grid-cols-[6rem_1fr] items-baseline gap-4 py-4 md:px-6">
        <dt class="text-xs font-bold text-base-content/60">座位</dt>
        <dd class="font-mono text-base font-bold">
          <template v-if="order.seats.length">
            <span v-for="s in order.seats" :key="s.label" class="block">{{ formatSeat(s.label) }}</span>
          </template>
          <template v-else>—</template>
        </dd>
      </div>
      <div class="grid grid-cols-[6rem_1fr] items-baseline gap-4 py-4 md:px-6">
        <dt class="text-xs font-bold text-base-content/60">領票時間</dt>
        <dd class="font-mono text-sm tabular-nums">{{ formatTime(order.claimedAt) }}</dd>
      </div>
      <div class="grid grid-cols-[6rem_1fr] items-baseline gap-4 py-4 md:px-6">
        <dt class="text-xs font-bold text-base-content/60">入場時間</dt>
        <dd class="font-mono text-sm tabular-nums">{{ formatTime(order.checkedInAt) }}</dd>
      </div>
    </dl>
  </section>
</template>
