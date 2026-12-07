<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SectionLabel from '@/components/SectionLabel.vue'
import { EVENT } from '@/event'

// 活動時間、地點、票價都在 @/event 統一維護
const { concert, pickup, prices, membership } = EVENT

// 彩蛋：最後一項每次進首頁隨機抽一個
const bonus = EVENT.bringBonus[Math.floor(Math.random() * EVENT.bringBonus.length)]!
const bring = [
  ...EVENT.bring.map((label) => ({ label, note: '' })),
  { label: bonus, note: EVENT.bringBonusNote },
]
</script>

<template>
  <!--
    Swiss 網格：全頁共用 12 欄（md 以上），所有區塊只用 4 / 8 / 12 欄寬，
    因此每條縱向分隔線都落在同一組 1/3、2/3 位置上。
    紅色只保留給兩處：標題句號、主要 CTA。
  -->
  <div class="mx-auto max-w-7xl px-4 md:px-8">
    <!-- ============================================================
         01 HERO — 左 8 欄標題 ／ 右 4 欄演出資料
         ============================================================ -->
    <section class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
      <div class="py-10 md:col-span-8 md:py-16 md:pr-8">
        <SectionLabel tone="muted">01 — Christmas Concert 2026</SectionLabel>
        <h1
          class="mt-4 font-sans text-6xl leading-[1.05] font-black tracking-tight text-base-content md:text-8xl"
        >
          聖<span class="text-primary">淡江</span>至<br />
          演唱會
        </h1>
        <p class="mt-6 max-w-md text-base leading-relaxed text-base-content/75 md:text-lg">
          線上索票，現場領取紙本票券。
        </p>
      </div>

      <dl
        class="grid grid-cols-2 border-t-2 border-base-content md:col-span-4 md:grid-cols-1 md:content-end md:border-t-0 md:border-l-2"
      >
        <div class="col-span-2 py-6 md:col-span-1 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">日期</dt>
          <dd class="mt-1 font-mono text-5xl font-black tabular-nums md:text-6xl">
            {{ concert.date }}<span class="ml-2 align-top text-base">{{ concert.weekday }}</span>
          </dd>
        </div>
        <div class="border-t-2 border-base-content py-6 pr-4 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">入場</dt>
          <dd class="mt-1 font-mono text-3xl font-black tabular-nums">{{ concert.doors }}</dd>
        </div>
        <div class="border-t-2 border-l-2 border-base-content py-6 pl-4 md:border-l-0 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">開演</dt>
          <dd class="mt-1 font-mono text-3xl font-black tabular-nums">{{ concert.start }}</dd>
        </div>
        <div class="col-span-2 border-t-2 border-base-content py-6 md:col-span-1 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">地點</dt>
          <dd class="mt-1 text-2xl font-black">{{ concert.venue }}</dd>
        </div>
      </dl>
    </section>

    <!-- ============================================================
         02 領票 — 左 4 欄標題 ／ 右 8 欄資料
         ============================================================ -->
    <section class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
      <header class="py-8 md:col-span-4 md:pr-6">
        <SectionLabel tone="muted">02 — Pickup</SectionLabel>
        <h2 class="mt-2 text-3xl font-black md:text-4xl">領票</h2>
      </header>
      <dl
        class="grid grid-cols-1 divide-y-2 divide-base-content border-t-2 border-base-content md:col-span-8 md:grid-cols-2 md:divide-x-2 md:divide-y-0 md:border-t-0 md:border-l-2"
      >
        <div class="py-8 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">日期（每日）</dt>
          <dd class="mt-1 font-mono text-3xl font-black tabular-nums">{{ pickup.from }} — {{ pickup.to }}</dd>
          <dt class="mt-6 text-xs font-bold text-base-content/60">時段</dt>
          <dd
            v-for="slot in pickup.slots"
            :key="slot"
            class="mt-1 font-mono text-xl font-black tabular-nums"
          >
            {{ slot }}
          </dd>
        </div>
        <div class="py-8 md:px-6">
          <dt class="text-xs font-bold text-base-content/60">地點</dt>
          <dd class="mt-1 text-3xl font-black">{{ pickup.place }}</dd>
          <dd class="mt-1 font-mono text-sm text-base-content/60">{{ pickup.room }}</dd>
        </div>
      </dl>
    </section>

    <!-- ============================================================
         03 票價 — 每個樓層一欄，數字即主角
         ============================================================ -->
    <section class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
      <header class="py-8 md:col-span-4 md:pr-6">
        <SectionLabel tone="muted">03 — Price</SectionLabel>
        <h2 class="mt-2 text-3xl font-black md:text-4xl">票價</h2>
        <p class="mt-3 text-sm leading-relaxed text-base-content/70">
          幣別 TWD。會員為{{ membership }}。
        </p>
      </header>
      <div
        class="grid grid-cols-1 divide-y-2 divide-base-content border-t-2 border-base-content md:col-span-8 md:grid-cols-2 md:divide-x-2 md:divide-y-0 md:border-t-0 md:border-l-2"
      >
        <div v-for="p in prices" :key="p.floor" class="py-8 md:px-6">
          <p class="flex items-baseline gap-3">
            <span class="font-mono text-3xl font-black">{{ p.floor }}</span>
            <span class="text-lg font-black">{{ p.kind }}</span>
          </p>
          <dl class="mt-6 grid grid-cols-2 gap-4">
            <div>
              <dt class="text-xs font-bold text-base-content/60">會員優惠價</dt>
              <dd class="mt-1 font-mono text-5xl font-black tabular-nums">{{ p.member }}</dd>
            </div>
            <div>
              <dt class="text-xs font-bold text-base-content/60">未繳會費</dt>
              <dd class="mt-1 font-mono text-5xl font-black text-base-content/40 tabular-nums">
                {{ p.general }}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <!-- ============================================================
         04 請攜帶 — 編號清單
         ============================================================ -->
    <section class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12">
      <header class="py-8 md:col-span-4 md:pr-6">
        <SectionLabel tone="muted">04 — Bring</SectionLabel>
        <h2 class="mt-2 text-3xl font-black md:text-4xl">請攜帶</h2>
      </header>
      <ol
        class="divide-y-2 divide-base-content border-t-2 border-base-content md:col-span-8 md:border-t-0 md:border-l-2"
      >
        <li
          v-for="(item, i) in bring"
          :key="item.label"
          class="relative grid grid-cols-[3.5rem_1fr] items-baseline py-8 text-2xl leading-none font-black md:grid-cols-[4.5rem_1fr] md:px-6 md:text-3xl"
        >
          <!-- 編號與文字同字級、同 leading，基線才會對齊 -->
          <span class="font-mono text-base-content/30 tabular-nums">
            {{ String(i + 1).padStart(2, '0') }}
          </span>
          <span>{{ item.label }}</span>
          <!-- 備註絕對定位，不撐高這一列，三列保持等高 -->
          <span
            v-if="item.note"
            class="absolute right-0 bottom-2 text-xs leading-none font-normal text-base-content/50 md:right-6"
          >
            {{ item.note }}
          </span>
        </li>
      </ol>
    </section>

    <!-- ============================================================
         05 / 06 入口 — 索票跨 8 欄、查詢佔 4 欄，沿用同一組縱線
         ============================================================ -->
    <section class="mb-10 grid grid-cols-1 border-b-2 border-base-content md:mb-14 md:grid-cols-12">
      <RouterLink
        to="/ticket"
        class="group bg-primary py-10 text-primary-content md:col-span-8 md:px-8 md:py-14"
      >
        <div class="px-6 md:px-0">
          <SectionLabel tone="inherit" class="opacity-80">05 — Get Ticket</SectionLabel>
          <h2 class="mt-3 text-5xl font-black tracking-tight md:text-6xl">我要索票</h2>
          <p class="mt-3 text-sm leading-relaxed opacity-85">
            填寫學號與姓名，選擇樓層票種，立即搶票。
          </p>
          <span
            class="mt-8 inline-block border-2 border-primary-content px-5 py-2 text-sm font-black tracking-widest transition-colors group-hover:bg-primary-content group-hover:text-primary"
          >
            開始索票 →
          </span>
        </div>
      </RouterLink>

      <RouterLink
        to="/pass"
        class="group border-t-2 border-base-content py-10 md:col-span-4 md:border-t-0 md:border-l-2 md:px-6 md:py-14"
      >
        <SectionLabel tone="muted">06 — My Pass</SectionLabel>
        <h2 class="mt-3 text-3xl font-black text-base-content md:text-4xl">查詢我的票</h2>
        <p class="mt-3 text-sm leading-relaxed text-base-content/70">
          輸入憑證號碼或學號，呼叫你的 QRCode 授權碼。
        </p>
        <span
          class="mt-8 inline-block border-2 border-base-content px-5 py-2 text-sm font-black tracking-widest transition-colors group-hover:bg-base-content group-hover:text-base-100"
        >
          前往查詢 →
        </span>
      </RouterLink>
    </section>
  </div>
</template>
