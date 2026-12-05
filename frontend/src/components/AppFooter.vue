<script setup lang="ts">
import { RouterLink } from 'vue-router'

/**
 * AppFooter — 巨大且宽的 TKUSA 字母横排（Swiss 海报式排字）+ 版权列
 */
</script>

<template>
  <footer class="mt-auto border-t-2 border-base-content bg-secondary text-secondary-content">
    <!-- 巨型字母：五个字母撑满整个版面宽度 -->
    <div class="overflow-hidden pt-6 md:pt-10" role="img" aria-label="TKUSA">
      <div
        class="mx-auto flex w-full max-w-[1600px] select-none items-end justify-between px-2 leading-[0.78] font-black md:px-6"
        aria-hidden="true"
      >
        <span class="footer-letter">T</span>
        <span class="footer-letter">K</span>
        <span class="footer-letter">U</span>
        <span class="footer-letter">S</span>
        <span class="footer-letter">A</span>
        <span
          class="mb-[0.9vw] size-[clamp(0.75rem,2.4vw,2.5rem)] shrink-0 bg-primary md:mb-[1.2vw]"
        ></span>
      </div>
    </div>

    <!-- 版权列：等宽小字，左右对称信息栏 -->
    <div
      class="mx-auto flex max-w-7xl flex-col gap-1 border-t-2 border-secondary-content/25 px-4 py-4 font-mono text-[10px] font-bold uppercase tracking-[0.2em] md:flex-row md:items-center md:justify-between md:px-8"
    >
      <span>© 2026 TKUSA — Tamkang University Student Association</span>
      <span class="flex items-center gap-4">
        <span>聖淡江至演唱會 · All Rights Reserved.</span>
        <!-- Admin 入口：低调放在版权列，避免一般用户误入 -->
        <RouterLink to="/admin" class="underline-offset-4 hover:text-primary hover:underline">
          Admin
        </RouterLink>
      </span>
    </div>
  </footer>
</template>

<style scoped>
/* 巨型 TKUSA 字母：以 vw 为单位撑满版面，随视口等比缩放 */
.footer-letter {
  font-size: clamp(3.5rem, 17.5vw, 15rem);
  letter-spacing: -0.02em;
}
</style>
