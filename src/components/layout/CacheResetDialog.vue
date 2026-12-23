<script setup lang="ts">
import { ref } from 'vue'
import { resetCache } from '@/lib/queryClient'
import { showCacheReset } from './cacheReset'

const loading = ref(false)
const failed = ref(false)
const confirmReset = async () => {
  loading.value = true
  failed.value = false
  try {
    await resetCache()
  } catch (error) {
    console.error(error)
    failed.value = true
    loading.value = false
  }
}
</script>

<template>
  <v-dialog v-model="showCacheReset" max-width="420" :persistent="loading">
    <v-card>
      <v-card-title class="text-wrap">キャッシュをすべて削除しますか？</v-card-title>
      <v-card-text>
        この端末に保存した rucQ
        のキャッシュを削除して再読み込みします。サーバー上の回答や参加登録は消えません。
        <v-alert v-if="failed" type="error" class="mt-3"
          >キャッシュを削除できませんでした。</v-alert
        >
      </v-card-text>
      <v-card-actions>
        <v-btn :disabled="loading" @click="showCacheReset = false">キャンセル</v-btn>
        <v-btn color="error" :loading="loading" @click="confirmReset">削除して再読み込み</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
