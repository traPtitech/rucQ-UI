<script setup lang="ts">
import BackgroundPattern from '@/components/generic/BackgroundPattern.vue'
import { showCacheReset } from '@/components/layout/cache/cacheReset'

defineProps<{ message: string; showRetry?: boolean }>()
defineEmits<{ retry: [] }>()

const version = __APP_VERSION__
</script>

<template>
  <background-pattern variant="primary" />
  <v-main :class="$style.container" class="pa-4">
    <div :class="$style.content" role="alert">
      <img src="/logo/logo-white.svg" :class="$style.logo" alt="rucQ" />
      <h1 class="text-h6">エラーが発生しました</h1>
      <p class="my-4">{{ message }}</p>
      <v-btn v-if="showRetry" prepend-icon="mdi-refresh" @click="$emit('retry')">再試行する</v-btn>
    </div>
    <v-btn :class="$style.cacheReset" variant="text" @click="showCacheReset = true"
      >キャッシュをすべて削除</v-btn
    >
    <span :class="$style.version">rucQ-UI v{{ version }}</span>
  </v-main>
</template>

<style module>
.container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100dvh;
  color: white;
  position: relative;
  padding-bottom: 100px !important;
}

.content {
  text-align: center;
}

.logo {
  width: 200px;
  margin-bottom: 40px;
}

.cacheReset {
  position: absolute;
  bottom: 48px;
}

.version {
  position: absolute;
  bottom: 24px;
  font-size: 14px;
}
</style>
