<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="mx-auto flex max-w-7xl flex-col justify-center px-4 py-20 md:px-8">
    <!-- 巨型 404：与 footer TKUSA 同一套 Swiss 海报排字语言 -->
    <h1
      class="select-none text-center leading-[0.78] font-black text-base-content"
      style="font-size: clamp(6rem, 30vw, 26rem)"
      aria-hidden="true"
    >
      4<span class="text-primary">0</span>4
    </h1>
    <div class="mx-auto mt-8 max-w-md border-t-2 border-base-content pt-6 text-center">
      <p class="font-mono text-xs font-bold uppercase tracking-[0.3em] text-primary">
        Page Not Found
      </p>
      <p class="mt-3 text-sm text-base-content/70">這個頁面不存在，或已被移出演出名單。</p>
      <RouterLink
        to="/"
        class="mt-6 inline-block border-2 border-base-content bg-base-100 px-6 py-3 font-mono text-xs font-black uppercase tracking-widest hover:bg-base-content hover:text-base-100"
      >
        ← 回首頁
      </RouterLink>
    </div>
  </div>
</template>
