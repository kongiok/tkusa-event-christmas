<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 md:px-8">
    <!-- ============================================================
         HERO — Swiss 海报式排字：巨大标题 flush-left + 编号信息栅格
         ============================================================ -->
    <section class="border-b-2 border-base-content py-10 md:py-16">
      <SectionLabel>2026 · Christmas Concert · Tamkang University</SectionLabel>
      <h1
        class="mt-4 font-serif text-5xl leading-[1.05] font-black tracking-wide text-base-content md:text-8xl"
      >
        聖淡江<br />
        至演唱會<span class="text-primary">。</span>
      </h1>
      <p class="mt-6 max-w-xl text-base leading-relaxed text-base-content/75 md:text-lg">
        線上索票、現場領取紙本票券。會員資格：本學期初有繳納學生會費者。
      </p>
    </section>

    <!-- ============================================================
         資訊栅格 — 时间 / 地点 / 索票
         ============================================================ -->
    <section class="grid grid-cols-1 divide-y-2 divide-base-content border-b-2 border-base-content md:grid-cols-3 md:divide-x-2 md:divide-y-0">
      <div class="px-1 py-6 md:px-6">
        <SectionLabel>A — 領票時間</SectionLabel>
        <p class="mt-2 font-mono text-2xl font-black">12.07 — 12.11</p>
      </div>
      <div class="px-1 py-6 md:px-6">
        <SectionLabel>B — 領票地點</SectionLabel>
        <p class="mt-2 font-mono text-2xl font-black">SG203</p>
        <p class="font-mono text-xs text-base-content/60">學生會會辦</p>
      </div>
      <div class="px-1 py-6 md:px-6">
        <SectionLabel>C — 票種</SectionLabel>
        <p class="mt-2 font-mono text-2xl font-black">1F / 2F</p>
        <p class="font-mono text-xs text-base-content/60">一樓 1500 張 · 二樓 300 張</p>
      </div>
    </section>

    <!-- ============================================================
         两大入口 — 索票 / 查询
         ============================================================ -->
    <section class="grid gap-6 py-10 md:grid-cols-2 md:py-14">
      <RouterLink
        to="/ticket"
        class="group border-2 border-base-content bg-primary p-8 text-primary-content transition-transform hover:-translate-y-1 md:p-10"
      >
        <SectionLabel tone="inherit" class="opacity-80">01 — Get Ticket</SectionLabel>
        <h2 class="mt-3 font-serif text-4xl font-black md:text-5xl">我要索票</h2>
        <p class="mt-3 font-mono text-xs leading-relaxed opacity-85">
          填寫學號與姓名，選擇樓層票種，立即搶票。
        </p>
        <span
          class="mt-6 inline-block border-2 border-primary-content px-5 py-2 font-mono text-xs font-black uppercase tracking-widest transition-colors group-hover:bg-primary-content group-hover:text-primary"
        >
          開始索票 →
        </span>
      </RouterLink>

      <RouterLink
        to="/pass"
        class="group border-2 border-base-content bg-base-100 p-8 transition-transform hover:-translate-y-1 md:p-10"
      >
        <SectionLabel>02 — My Pass</SectionLabel>
        <h2 class="mt-3 font-serif text-4xl font-black text-base-content md:text-5xl">查詢我的票</h2>
        <p class="mt-3 font-mono text-xs leading-relaxed text-base-content/70">
          輸入憑證號碼或學號，呼叫你的 QRCode 授權碼。
        </p>
        <span
          class="mt-6 inline-block border-2 border-base-content px-5 py-2 font-mono text-xs font-black uppercase tracking-widest transition-colors group-hover:bg-base-content group-hover:text-base-100"
        >
          前往查詢 →
        </span>
      </RouterLink>
    </section>
  </div>
</template>
