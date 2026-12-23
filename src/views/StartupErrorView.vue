<script setup lang="ts">
import BackgroundPattern from '@/components/generic/BackgroundPattern.vue'
import { showCacheReset } from '@/components/layout/cache/cacheReset'
import { retry, startupError } from '@/lib/auth'

const version = __APP_VERSION__
</script>

<template>
  <background-pattern variant="primary" />
  <v-main :class="$style.container" class="pa-4">
    <div class="text-center" role="alert">
      <h1 class="text-h6">アプリを起動できませんでした</h1>
      <p class="my-4">{{ startupError }}</p>
      <v-btn prepend-icon="mdi-refresh" @click="retry">再試行する</v-btn>
      <div class="mt-3">
        <v-btn variant="text" @click="showCacheReset = true">キャッシュをすべて削除</v-btn>
      </div>
    </div>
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
}

.version {
  position: absolute;
  bottom: 24px;
  font-size: 14px;
}
</style>
