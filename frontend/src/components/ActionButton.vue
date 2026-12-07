<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

/**
 * ActionButton — 全站按鈕（直角、外框）
 *
 * 三種狀態：
 * - 平常：只有外框
 * - hover：直接填滿實心色
 * - 按下：實心色再暗一點，並往右偏一點點，做出「被按下去」的感覺
 *
 * variant：
 * - "cta"：primary 紅
 * - "neutral"：墨色外框，hover 填 neutral 深綠
 * - "inverse"：放在 primary 紅色區塊上的 CTA，白框白字，hover 變白底紅字
 *
 * 渲染成什麼：
 * - 給了 `to` → 連結
 * - 加了 `group-press` → <span>，用在外層已經是整塊可點連結的情況，
 *   由外層（需有 `group` class）的 hover / 按下觸發
 * - 其他 → <button>（可用 type="submit"、disabled）
 *
 * size="lg" 用在表單送出這類主要動作。
 */
const {
  to,
  variant = 'neutral',
  groupPress = false,
  type = 'button',
  disabled = false,
  size = 'md',
} = defineProps<{
  to?: RouteLocationRaw
  variant?: 'cta' | 'neutral' | 'inverse'
  groupPress?: boolean
  type?: 'button' | 'submit'
  disabled?: boolean
  size?: 'md' | 'lg'
}>()

// Tailwind 只認得完整寫出的 class，所以每種組合都列出來
const BASE = {
  cta: 'border-primary text-primary',
  neutral: 'border-base-content text-base-content',
  inverse: 'border-primary-content text-primary-content',
} as const

const STATES = {
  self: {
    cta: 'hover:bg-primary hover:text-primary-content',
    neutral: 'hover:border-neutral hover:bg-neutral hover:text-neutral-content',
    inverse: 'hover:bg-primary-content hover:text-primary',
  },
  group: {
    cta: 'group-hover:bg-primary group-hover:text-primary-content',
    neutral: 'group-hover:border-neutral group-hover:bg-neutral group-hover:text-neutral-content',
    inverse: 'group-hover:bg-primary-content group-hover:text-primary',
  },
} as const

const classes = computed(() => [
  'inline-flex cursor-pointer items-center justify-center gap-3 border-2 font-black tracking-widest transition-all duration-150 ease-out select-none disabled:pointer-events-none disabled:opacity-40',
  size === 'lg' ? 'px-8 py-4 text-base' : 'px-5 py-2 text-sm',
  BASE[variant],
  STATES[groupPress ? 'group' : 'self'][variant],
  // 按下：在 hover 的實心色上再暗一點，並往右偏一點點
  groupPress
    ? 'group-active:brightness-90 group-active:translate-x-0.5 group-active:rotate-1'
    : 'active:brightness-90 active:translate-x-0.5 active:rotate-1',
])
</script>

<template>
  <RouterLink v-if="to" :to="to" :class="classes">
    <slot />
    <span aria-hidden="true">→</span>
  </RouterLink>
  <span v-else-if="groupPress" :class="classes">
    <slot />
    <span aria-hidden="true">→</span>
  </span>
  <button v-else :type="type" :disabled="disabled" :class="classes">
    <slot />
    <span aria-hidden="true">→</span>
  </button>
</template>
