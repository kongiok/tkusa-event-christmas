<script setup lang="ts">
import { RouterLink } from 'vue-router'

/**
 * SiteBrand — 「聖淡江至演唱會」标志（红方块 + 字标 + 等宽副标）
 * header 与 sidebar 顶部共用；compact 用于 sidebar 等空间受限处
 */
withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })
</script>

<template>
  <RouterLink to="/" class="flex items-center gap-3">
    <span
      class="grid shrink-0 place-items-center bg-primary font-serif font-black leading-none text-primary-content"
      :class="compact ? 'size-9 text-xl' : 'size-11 text-2xl'"
      aria-hidden="true"
    >
      聖
    </span>
    <span class="flex flex-col leading-none">
      <span
        class="font-serif font-black tracking-widest text-base-content"
        :class="compact ? 'text-base' : 'text-lg md:text-xl'"
      >
        聖淡江至演唱會
      </span>
      <span
        class="mt-1.5 font-mono font-bold uppercase tracking-[0.3em] text-primary"
        :class="compact ? 'text-[8px]' : 'text-[9px] md:text-[10px]'"
      >
        TKU&nbsp;×&nbsp;SA Christmas Concert&nbsp;—&nbsp;2026
      </span>
    </span>
  </RouterLink>
</template>
