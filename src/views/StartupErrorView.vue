<script setup lang="ts">
import { showCacheReset } from '@/components/layout/cache/cacheReset'
import { startupError } from '@/lib/startup'

const retry = () => location.reload()
</script>

<template>
  <v-main class="d-flex align-center justify-center pa-4 bg-primary">
    <div class="text-center" role="alert">
      <h1 class="text-h6">アプリを起動できませんでした</h1>
      <p class="my-4">{{ startupError }}</p>
      <v-btn prepend-icon="mdi-refresh" @click="retry">再試行する</v-btn>
      <div class="mt-3">
        <v-btn variant="text" @click="showCacheReset = true">キャッシュをすべて削除</v-btn>
      </div>
    </div>
  </v-main>
</template>
