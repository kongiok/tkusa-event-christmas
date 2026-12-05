<script setup lang="ts">
import SectionLabel from './SectionLabel.vue'

/**
 * TicketPass — 票券 / QRCode 授權碼共用卡片
 * 用于 /ticket/:passId（索票成功）与 /pass/:passId（查询结果）
 */
withDefaults(
  defineProps<{
    passId: string
    serials?: string[]
    name?: string
    studentId?: string
    seat?: string
    qty?: number
    claimed?: boolean
  }>(),
  { serials: () => [], name: '', studentId: '', seat: '', qty: 0, claimed: false },
)
</script>

<template>
  <div class="border-2 border-base-content bg-base-100">
    <!-- 卡片头：PASS ID + 状态 -->
    <div
      class="flex items-center justify-between border-b-2 border-base-content bg-secondary px-5 py-3 text-secondary-content"
    >
      <span class="font-mono text-xs font-bold uppercase tracking-[0.3em]">Concert Pass</span>
      <span
        class="border-2 px-3 py-0.5 font-mono text-xs font-black uppercase tracking-widest"
        :class="claimed ? 'border-success bg-success text-success-content' : 'border-primary bg-primary text-primary-content'"
      >
        {{ claimed ? '已核發紙本票' : '未領取' }}
      </span>
    </div>

    <div class="grid gap-8 p-6 md:grid-cols-[1fr_auto] md:p-8">
      <!-- 左：QRCode 授权码 -->
      <div class="flex flex-col items-start gap-3">
        <SectionLabel>01 — Authorization QR</SectionLabel>
        <!-- TODO: 接入 QR 库（如 qrcode）渲染后端签章 token -->
        <div
          class="grid aspect-square w-full max-w-56 place-items-center border-2 border-base-content bg-base-200"
          role="img"
          :aria-label="`QRCode 授权码 ${passId}`"
        >
          <span class="font-mono text-[10px] font-bold uppercase tracking-widest text-base-content/50">
            QR CODE<br />待接入
          </span>
        </div>
        <p class="font-mono text-[10px] leading-relaxed text-base-content/60">
          現場出示此碼，核對學生證正本後發放紙本票券
        </p>
      </div>

      <!-- 右：票券信息（Swiss 数据表格式排版） -->
      <dl class="w-full min-w-56 font-mono text-sm">
        <SectionLabel class="block">02 — Ticket Info</SectionLabel>
        <div class="mt-3 flex flex-col divide-y-2 divide-base-content/15 border-2 border-base-content">
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Pass ID</dt>
            <dd class="font-black text-primary">{{ passId }}</dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Serial</dt>
            <dd class="font-black text-secondary">{{ serials.length ? serials.join(', ') : '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Name</dt>
            <dd>{{ name || '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Student</dt>
            <dd>{{ studentId || '—' }}</dd>
          </div>
          <div class="flex justify-between gap-4 px-4 py-2.5">
            <dt class="text-[10px] font-bold uppercase tracking-widest text-base-content/60">Type</dt>
            <dd>{{ seat ? `${seat} × ${qty}` : '—' }}</dd>
          </div>
        </div>
      </dl>
    </div>
  </div>
</template>
