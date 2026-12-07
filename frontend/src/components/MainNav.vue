<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { NAV_ITEMS } from '@/navigation'

/**
 * MainNav — 主导航，两种形态共用同一份 NAV_ITEMS：
 * - variant="header"：桌面横排，红线在选项文字下方
 * - variant="sidebar"：手机整页侧栏，巨型排字，红条在左侧
 *
 * 选取线只有一条：滑鼠移到哪个选项就滑过去，离开后滑回当前页；
 * 换页时也是从旧位置滑到新位置。
 */
const { variant = 'header' } = defineProps<{ variant?: 'header' | 'sidebar' }>()
const route = useRoute()

const navEl = ref<HTMLElement | null>(null)

function isActive(to: string) {
  if (to === '/') return route.path === '/'
  return route.path === to || route.path.startsWith(`${to}/`)
}

const activeIndex = computed(() => NAV_ITEMS.findIndex((item) => isActive(item.to)))
const hoverIndex = ref<number | null>(null)
const targetIndex = computed(() => hoverIndex.value ?? activeIndex.value)

/** 选取线位置：header 用 x / 宽度（y 固定在文字下方），sidebar 用 y / 高度 */
const bar = ref({ pos: 0, size: 0, cross: 0, visible: false })
/** 首次定位不做动画，避免载入时从 0 滑进来 */
const animate = ref(false)

function measure() {
  const links = navEl.value?.querySelectorAll<HTMLElement>('[data-nav-link]')
  const el = links?.[targetIndex.value]
  if (!el) {
    bar.value = { ...bar.value, visible: false }
    return
  }
  bar.value =
    variant === 'header'
      ? { pos: el.offsetLeft, size: el.offsetWidth, cross: el.offsetTop + el.offsetHeight, visible: true }
      : { pos: el.offsetTop, size: el.offsetHeight, cross: 0, visible: true }
}

const barStyle = computed(() =>
  variant === 'header'
    ? {
        width: `${bar.value.size}px`,
        transform: `translate(${bar.value.pos}px, ${bar.value.cross}px)`,
      }
    : { height: `${bar.value.size}px`, transform: `translateY(${bar.value.pos}px)` },
)

watch(targetIndex, () => nextTick(measure))

function onFocusOut(e: FocusEvent) {
  if (!navEl.value?.contains(e.relatedTarget as Node | null)) hoverIndex.value = null
}

let observer: ResizeObserver | undefined
onMounted(async () => {
  measure()
  observer = new ResizeObserver(measure)
  if (navEl.value) observer.observe(navEl.value)
  await document.fonts?.ready
  measure()
  requestAnimationFrame(() => {
    animate.value = true
  })
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <!-- ===== Header 横排 ===== -->
  <nav
    v-if="variant === 'header'"
    ref="navEl"
    class="relative h-full"
    aria-label="主要導覽"
    @mouseleave="hoverIndex = null"
    @focusout="onFocusOut"
  >
    <ul class="flex h-full items-center gap-8">
      <li v-for="(item, i) in NAV_ITEMS" :key="item.to">
        <RouterLink
          :to="item.to"
          data-nav-link
          class="flex items-baseline gap-2 pt-1 pb-1.5 text-base-content"
          :aria-current="i === activeIndex ? 'page' : undefined"
          @mouseenter="hoverIndex = i"
          @focus="hoverIndex = i"
        >
          <span class="text-sm font-black">{{ item.zh }}</span>
          <span class="font-mono text-[11px] font-bold tracking-widest text-base-content/50 uppercase">
            {{ item.en }}
          </span>
        </RouterLink>
      </li>
    </ul>
    <!-- 选取线：贴在选项文字下方 -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-0 left-0 h-0.75 bg-primary"
      :class="[
        animate ? 'transition-[transform,width,opacity] duration-300 ease-out' : '',
        bar.visible ? 'opacity-100' : 'opacity-0',
      ]"
      :style="barStyle"
    />
  </nav>

  <!-- ===== Sidebar 整页巨型排字 ===== -->
  <nav
    v-else
    ref="navEl"
    class="relative flex flex-col border-t-2 border-base-content"
    aria-label="主要導覽"
    @mouseleave="hoverIndex = null"
    @focusout="onFocusOut"
  >
    <RouterLink
      v-for="(item, i) in NAV_ITEMS"
      :key="item.to"
      :to="item.to"
      data-nav-link
      class="block border-b-2 border-base-content py-7 pl-6 text-base-content"
      :aria-current="i === activeIndex ? 'page' : undefined"
      @mouseenter="hoverIndex = i"
      @focus="hoverIndex = i"
    >
      <span class="block text-5xl leading-none font-black">{{ item.zh }}</span>
      <span
        class="mt-3 block font-mono text-xs font-bold tracking-[0.35em] text-base-content/50 uppercase"
      >
        {{ item.en }}
      </span>
    </RouterLink>
    <!-- 选取线：左侧红条 -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-0 left-0 w-1.5 bg-primary"
      :class="[
        animate ? 'transition-[transform,height,opacity] duration-300 ease-out' : '',
        bar.visible ? 'opacity-100' : 'opacity-0',
      ]"
      :style="barStyle"
    />
  </nav>
</template>
