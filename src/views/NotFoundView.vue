<script setup lang="ts">
import HeaderButton from '@/components/layout/HeaderButton.vue'
import { showCacheReset } from '@/components/layout/cache/cacheReset'
import BackgroundPattern from '@/components/generic/BackgroundPattern.vue'

const version = __APP_VERSION__
</script>

<template>
  <header-button floating />
  <background-pattern variant="primary" />
  <div :class="$style.container">
    <h1 :class="$style.title">Not Found</h1>
    <h2 :class="$style.path">{{ $route.path }}</h2>
    <v-btn class="mt-6" prepend-icon="mdi-arrow-left" to="/?back=true">トップページに戻る</v-btn>
    <v-btn :class="$style.cacheReset" variant="text" @click="showCacheReset = true"
      >キャッシュをすべて削除</v-btn
    >
    <span :class="$style.version">rucQ-UI v{{ version }}</span>
  </div>
</template>

<style module>
.container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: white;
  position: relative;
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

.title {
  font-size: 48px;
}

.path {
  max-width: 90vw;
  overflow-wrap: anywhere;
  padding: 0px 20px;
  font-size: 24px;
  font-family: 'M PLUS Code Latin Variable';
  border-radius: 6px;
  border: 1px solid white;
}
</style>
