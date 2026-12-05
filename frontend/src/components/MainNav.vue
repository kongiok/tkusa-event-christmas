<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { NAV_ITEMS } from '@/navigation'

/**
 * MainNav — 主导航，两种形态共用同一份 NAV_ITEMS：
 * - variant="header"：桌面横排，等宽小字 + 编号，红线标示当前页
 * - variant="sidebar"：手机整页侧栏，Swiss 海报式巨型排字（编号 + 大字中文 + 等宽英文）
 */
withDefaults(defineProps<{ variant?: 'header' | 'sidebar' }>(), { variant: 'header' })
</script>

<template>
  <!-- ===== Header 横排 ===== -->
  <nav
    v-if="variant === 'header'"
    class="font-mono text-xs font-bold uppercase tracking-[0.2em]"
    aria-label="主要导航"
  >
    <ul class="flex items-center gap-4 md:gap-8">
      <li v-for="item in NAV_ITEMS" :key="item.to">
        <RouterLink :to="item.to" class="nav-link" active-class="nav-link--active">
          <span class="nav-index">{{ item.index }}</span>
          {{ item.zh }}<span class="hidden md:inline">&nbsp;{{ item.en }}</span>
        </RouterLink>
      </li>
    </ul>
  </nav>

  <!-- ===== Sidebar 整页巨型排字 ===== -->
  <nav v-else class="flex flex-col" aria-label="主要导航">
    <RouterLink
      v-for="item in NAV_ITEMS"
      :key="item.to"
      :to="item.to"
      class="sidebar-link border-b-2 border-base-content py-7 first:border-t-2"
      active-class="sidebar-link--active"
    >
      <span class="sidebar-index">{{ item.index }}</span>
      <span class="mt-2 block font-serif text-5xl leading-none font-black md:text-6xl">
        {{ item.zh }}
      </span>
      <span class="mt-3 block font-mono text-xs font-bold uppercase tracking-[0.35em] opacity-55">
        {{ item.en }}
      </span>
    </RouterLink>
  </nav>
</template>

<style scoped>
/* ------------------------------------------------------------------
   Header 形态：无装饰，仅以粗底线与红色标示当前位置
   ------------------------------------------------------------------ */
.nav-link {
  display: inline-flex;
  align-items: baseline;
  gap: 0.4em;
  padding-bottom: 0.35rem;
  border-bottom: 3px solid transparent;
  color: var(--color-base-content);
  text-decoration: none;
  transition:
    color 0.15s ease,
    border-color 0.15s ease;
}

.nav-link:hover {
  color: var(--color-primary);
  border-bottom-color: color-mix(in oklab, var(--color-primary) 35%, transparent);
}

.nav-link--active {
  color: var(--color-primary);
  border-bottom-color: var(--color-primary);
}

.nav-index {
  font-size: 0.65rem;
  color: var(--color-primary);
  letter-spacing: 0.1em;
}

/* ------------------------------------------------------------------
   Sidebar 形态：整页大字体，当前页以圣诞红 + 左侧红条标示
   ------------------------------------------------------------------ */
.sidebar-link {
  display: block;
  padding-left: 1rem;
  border-left: 6px solid transparent;
  color: var(--color-base-content);
  text-decoration: none;
  transition:
    color 0.15s ease,
    border-color 0.15s ease;
}

.sidebar-link:hover {
  color: var(--color-primary);
  border-left-color: color-mix(in oklab, var(--color-primary) 35%, transparent);
}

.sidebar-link--active {
  color: var(--color-primary);
  border-left-color: var(--color-primary);
}

.sidebar-index {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.3em;
  color: var(--color-primary);
}
</style>
