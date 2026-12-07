<script setup lang="ts">
import { RouterLink } from 'vue-router'

/**
 * SiteBrand — 「聖淡江至演唱會」标志（红方块 + 无衬线字标 + 等宽副标）
 * 红色只用在方块上，字标与副标保持墨色
 */
</script>

<template>
  <RouterLink to="/" class="flex items-center gap-3">
    <!--
      用 SVG 置中：dominant-baseline="central" 以漢字字身框的中心定位，
      不受各瀏覽器 / 備用字型的 ascent、descent 差異影響，上下左右都對稱
    -->
    <svg class="size-11 shrink-0" viewBox="0 0 44 44" aria-hidden="true">
      <rect width="44" height="44" class="fill-primary" />
      <text
        x="22"
        y="22.25"
        text-anchor="middle"
        dominant-baseline="central"
        font-size="24"
        font-weight="900"
        class="fill-primary-content font-sans"
      >
        聖
      </text>
    </svg>
    <span class="flex flex-col leading-none">
      <span class="text-lg font-black tracking-tight text-base-content md:text-xl">
        聖淡江至演唱會
      </span>
      <span
        class="mt-1.5 font-mono text-[11px] font-bold tracking-[0.2em] text-base-content/60 uppercase"
      >
        TKU × SA Christmas Concert 2026
      </span>
    </span>
  </RouterLink>
</template>
