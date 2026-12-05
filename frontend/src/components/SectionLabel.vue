<script setup lang="ts">
/**
 * SectionLabel — Swiss 编号小标签（等宽、全大写、宽字距）
 * 全站各区块标题上方的 "01 — XXX" 式标签统一由此组件渲染
 */
withDefaults(defineProps<{ tone?: 'primary' | 'success' | 'inherit' }>(), { tone: 'primary' })
</script>

<template>
  <span
    class="font-mono text-[10px] font-bold uppercase tracking-[0.3em]"
    :class="{
      'text-primary': tone === 'primary',
      'text-success': tone === 'success',
      'text-inherit': tone === 'inherit',
    }"
  >
    <slot />
  </span>
</template>
