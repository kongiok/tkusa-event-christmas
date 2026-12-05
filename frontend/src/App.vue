<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppFooter from '@/components/AppFooter.vue'
import AppHeader from '@/components/AppHeader.vue'

const route = useRoute()

/** meta.chrome === false 的路由（Admin）不渲染全站 header、footer */
const showChrome = computed(() => route.meta.chrome !== false)
</script>

<template>
  <div class="flex min-h-screen flex-col bg-base-200">
    <AppHeader v-if="showChrome" />

    <!-- 页面切换区域 -->
    <main class="flex-1">
      <RouterView />
    </main>

    <AppFooter v-if="showChrome" />
  </div>
</template>
