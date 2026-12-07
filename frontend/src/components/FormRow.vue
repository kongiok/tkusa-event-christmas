<script setup lang="ts">
import { useId } from 'vue'
import SectionLabel from './SectionLabel.vue'

/**
 * FormRow — 表單的一列，沿用首頁的 12 欄網格：
 * 左 4 欄是編號 + 欄位名稱，右 4 欄之後（8 欄）是輸入元件，中間一條直線。
 *
 * - 單一輸入框：傳 `for`（input 的 id），左側標題會是 <label>
 * - 一組選項（radio）：傳 `group`，整列是 role="group"，左側標題當 aria 名稱
 */
const {
  index,
  en,
  zh,
  for: htmlFor,
  group = false,
} = defineProps<{
  index: string
  en: string
  zh: string
  for?: string
  group?: boolean
}>()

const headId = useId()
</script>

<template>
  <div
    class="grid grid-cols-1 border-b-2 border-base-content md:grid-cols-12"
    :role="group ? 'group' : undefined"
    :aria-labelledby="group ? headId : undefined"
  >
    <component
      :is="htmlFor ? 'label' : 'div'"
      :id="headId"
      :for="htmlFor"
      class="block pt-6 md:col-span-4 md:py-8 md:pr-6"
    >
      <SectionLabel tone="muted">{{ index }} — {{ en }}</SectionLabel>
      <span class="mt-1 block text-2xl font-black">{{ zh }}</span>
    </component>
    <div class="pt-3 pb-6 md:col-span-8 md:border-l-2 md:border-base-content md:py-8 md:pl-6">
      <slot />
    </div>
  </div>
</template>
