<script setup lang="ts">
/**
 * SectionLabel — Swiss 编号小标签（等宽、全大写、宽字距）
 * 全站各区块标题上方的 "01 — XXX" 式标签统一由此组件渲染
 */
const { tone = 'primary' } = defineProps<{
  tone?: 'primary' | 'success' | 'inherit' | 'muted'
}>()
</script>

<template>
  <span
    class="font-mono text-[10px] font-bold uppercase tracking-[0.3em]"
    :class="{
      'text-primary': tone === 'primary',
      'text-success': tone === 'success',
      'text-inherit': tone === 'inherit',
      'text-base-content/60': tone === 'muted',
    }"
  >
    <slot />
  </span>
</template>
