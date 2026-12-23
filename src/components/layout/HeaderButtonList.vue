<script setup lang="ts">
import { showCacheReset } from './cache/cacheReset'
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <v-list dense>
    <v-list-item
      v-if="router.currentRoute.value.path !== '/'"
      prepend-icon="mdi-arrow-right"
      @click="router.push('/?back=true')"
    >
      トップページに戻る
    </v-list-item>
    <v-list-item prepend-icon="mdi-delete-outline" @click="showCacheReset = true">
      キャッシュをすべて削除
    </v-list-item>
  </v-list>
</template>

<style module>
.divider {
  margin: 8px 0;
}
</style>
