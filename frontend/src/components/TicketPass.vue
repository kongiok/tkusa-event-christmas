<script setup lang="ts">
import { computed } from 'vue'
import { renderSVG } from 'uqr'
import SectionLabel from './SectionLabel.vue'
import { encodeTicketQr, formatSeat, formatSerial, type Order } from '@/api'

/**
 * TicketPass — 票券 / QRCode 授權碼共用卡片
 * 用于 /ticket/:passId（索票成功）与 /pass/:passId（查询结果）
 * QR Code 內容為 序號＋學號＋姓名，現場由管理員掃描後向後端核對
 */
const { order } = defineProps<{
  order: Order
}>()

const qrSvg = computed(() =>
  renderSVG(encodeTicketQr({ serial: order.serial, studentId: order.studentId, name: order.name }), {
    ecc: 'M',
    border: 2,
  }),
)

const badge = computed(() => {
  if (order.status === 'cancelled') return { text: '已取消', class: 'border-base-content/40 bg-base-200 text-base-content/60' }
  if (order.checkedInAt) return { text: '已入場', class: 'border-success bg-success text-success-content' }
  if (order.claimedAt) return { text: '已領紙本票', class: 'border-success bg-success text-success-content' }
  return { text: '未領取', class: 'border-primary bg-primary text-primary-content' }
})

const formatTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString('zh-TW', { hour12: false }) : '—')
</script>

<template>
  <div class="border-2 border-base-content bg-base-100">
    <!-- 卡片头：PASS ID + 状态 -->
    <div
      class="flex items-center justify-between border-b-2 border-base-content bg-secondary px-5 py-3 text-secondary-content"
    >
      <span class="font-mono text-xs font-bold uppercase tracking-[0.3em]">Concert Pass</span>
      <span class="border-2 px-3 py-0.5 font-mono text-xs font-black uppercase tracking-widest" :class="badge.class">
        {{ badge.text }}
      </span>
    </div>

    <div class="grid gap-8 p-6 md:grid-cols-[1fr_auto] md:p-8">
      <!-- 左：QRCode 授权码 -->
      <div class="flex flex-col items-start gap-3">
        <SectionLabel>01 — Authorization QR</SectionLabel>
        <!-- eslint-disable vue/no-v-html -- SVG 由 uqr 依本地資料產生，不含使用者可控的標記 -->
        <div
          class="aspect-square w-full max-w-56 border-2 border-base-content bg-white [&>svg]:h-full [&>svg]:w-full"
          role="img"
          :aria-label="`QRCode 授权码 ${formatSerial(order.serial)}`"
          v-html="qrSvg"
        />
        <!-- eslint-enable vue/no-v-html -->
        <p class="font-mono text-[10px] leading-relaxed text-base-content/60">
          現場出示此碼，核對學生證正本後發放紙本票券
        </p>
      </div>

      <!-- 右：票券信息（Swiss 数据表格式排版） -->
      <dl class="w-full min-w-56 font-mono text-sm">
        <SectionLabel class="block">02 — Ticket Info</SectionLabel>
        <div class="mt-3 flex flex-col divide-y-2 divide-base-content/15 border-2 border-base-content">
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Serial</dt>
            <dd class="font-black text-primary">{{ formatSerial(order.serial) }}</dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Seats</dt>
            <dd class="text-right">
              <template v-if="order.seats.length">
                <span v-for="s in order.seats" :key="s.label" class="block">{{ formatSeat(s.label) }}</span>
              </template>
              <template v-else>—</template>
            </dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Name</dt>
            <dd>{{ order.name }}</dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Student</dt>
            <dd>{{ order.studentId }}</dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Type</dt>
            <dd>{{ order.floor }} × {{ order.qty }}</dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Claimed</dt>
            <dd class="text-xs">{{ formatTime(order.claimedAt) }}</dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Entered</dt>
            <dd class="text-xs">{{ formatTime(order.checkedInAt) }}</dd>
          </div>
        </div>
      </dl>
    </div>
  </div>
</template>
