<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import MainNav from './MainNav.vue'
import SiteBrand from './SiteBrand.vue'

/**
 * AppHeader — 全站页头（桌面：横排导航 / 手机：汉堡按钮 + 整页 sidebar）
 * sidebar 以 Teleport 挂到 body，路由切换、Esc、点击链接都会关闭
 */
const route = useRoute()
const sidebarOpen = ref(false)

// 路由切换后自动收起 sidebar
watch(
  () => route.fullPath,
  () => {
    sidebarOpen.value = false
  },
)

// 打开时锁定背景滚动
watch(sidebarOpen, (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
})

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') sidebarOpen.value = false
}

watch(sidebarOpen, (open) => {
  if (open) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <header class="sticky top-0 z-40 border-b-2 border-base-content bg-base-100">
    <div class="mx-auto grid max-w-7xl grid-cols-[auto_1fr] items-center gap-6 px-4 py-4 md:px-8">
      <!-- Logo -->
      <SiteBrand class="col-start-1" />

      <!-- 桌面：横排导航 / 手机：汉堡按钮 -->
      <div class="col-start-2 flex items-center justify-end gap-4">
        <MainNav variant="header" class="hidden md:block" />
        <button
          type="button"
          class="flex flex-col items-end gap-[5px] border-2 border-base-content bg-base-100 px-3 py-2.5 transition-colors hover:bg-base-content md:hidden"
          :aria-expanded="sidebarOpen"
          aria-controls="mobile-sidebar"
          aria-label="開啟選單"
          @click="sidebarOpen = true"
        >
          <span class="block h-[3px] w-6 bg-base-content transition-colors group-hover:bg-base-100"></span>
          <span class="block h-[3px] w-6 bg-base-content"></span>
          <span class="block h-[3px] w-4 bg-primary"></span>
        </button>
      </div>
    </div>
  </header>

  <!-- ==============================================================
       整页 Sidebar（仅手机触发，Teleport 到 body 覆盖全屏）
       ============================================================== -->
  <Teleport to="body">
    <Transition name="sidebar">
      <div
        v-if="sidebarOpen"
        id="mobile-sidebar"
        class="fixed inset-0 z-50 flex flex-col bg-base-200 md:hidden"
        role="dialog"
        aria-modal="true"
        aria-label="導覽選單"
      >
        <!-- Sidebar 顶栏：品牌 + 关闭 -->
        <div class="flex items-center justify-between border-b-2 border-base-content bg-base-100 px-4 py-4">
          <SiteBrand compact />
          <button
            type="button"
            class="flex items-center gap-2 border-2 border-base-content bg-base-100 px-4 py-2.5 font-mono text-xs font-black uppercase tracking-widest transition-colors hover:bg-primary hover:text-primary-content"
            aria-label="關閉選單"
            @click="sidebarOpen = false"
          >
            ✕ Close
          </button>
        </div>

        <!-- 巨型导航 -->
        <div class="flex-1 overflow-y-auto px-4 py-10 md:px-8">
          <MainNav variant="sidebar" />
        </div>

        <!-- Sidebar 底栏：Admin 入口 + 版权 -->
        <div
          class="flex items-center justify-between border-t-2 border-base-content bg-base-100 px-4 py-4 font-mono text-[10px] font-bold uppercase tracking-[0.2em]"
        >
          <RouterLink to="/admin" class="underline-offset-4 hover:text-primary hover:underline">
            Admin
          </RouterLink>
          <span>© 2026 TKUSA · All Rights Reserved.</span>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
/* 整页 sidebar：自右侧滑入，Swiss 式的干脆利落 */
.sidebar-enter-active,
.sidebar-leave-active {
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.sidebar-enter-from,
.sidebar-leave-to {
  transform: translateX(100%);
}
</style>
