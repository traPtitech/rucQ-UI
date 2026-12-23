<script setup lang="ts">
import { ref } from 'vue'
import UserIcon from '@/components/generic/UserIcon.vue'
import { useCampStore } from '@/store'

const props = defineProps<{ campId: number }>()
const loading = ref(false)
const failed = ref(false)
const campStore = useCampStore()

const dialog = ref(false)
const openDialog = () => {
  failed.value = false
  dialog.value = true
}

const confirmUnregistration = async () => {
  if (loading.value) return
  loading.value = true
  failed.value = false
  try {
    await campStore.unregister(props.campId)
    dialog.value = false
  } catch (error) {
    console.error(error)
    failed.value = true
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <v-card :class="$style.container">
    <div :class="$style.header">
      <user-icon :size="28" />
      <h3 class="text-h6 font-weight-bold">合宿への参加</h3>
    </div>

    <div :class="$style.statusRow">
      <div :class="$style.registeredLabel">
        <v-icon color="success" size="20">mdi-check-circle-outline</v-icon>
        <span>参加登録済み</span>
      </div>

      <v-btn color="error" variant="outlined" size="small" class="text-none" @click="openDialog">
        参加を取り消す
      </v-btn>
    </div>
  </v-card>

  <v-dialog v-model="dialog" width="400" :persistent="loading">
    <v-card>
      <v-card-title class="text-h6 font-weight-bold"> 参加取り消しの確認 </v-card-title>

      <v-card-text class="pb-2">
        <div v-if="loading" class="d-flex flex-column align-center py-4" role="status">
          <v-progress-circular indeterminate color="primary" size="32" class="mb-2" />
          <span class="text-body-2">参加取り消し中...</span>
        </div>
        <template v-else>
          <p class="text-body-1 mb-0">この合宿への参加を取り消しますか？</p>
          <v-alert v-if="failed" type="error" class="mt-2"
            >参加取り消しに失敗しました。もう一度お試しください。</v-alert
          >
        </template>
      </v-card-text>

      <v-card-actions v-if="!loading" class="pa-4 pt-2">
        <v-spacer />
        <v-btn variant="text" class="text-none" @click="dialog = false"> キャンセル </v-btn>
        <v-btn color="error" class="text-none ml-2" @click="confirmUnregistration">
          参加を取り消す
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style module>
.container {
  margin: 24px 0 16px 0;
  padding: 24px;
  box-shadow: 0 2px 4px 0 rgba(0, 0, 0, 0.1) !important;
  border: 1px solid #e9e5d9;
  display: flex;
  flex-direction: column;
}

.header {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
  gap: 16px;
}

.participateButton {
  height: 48px;
  font-weight: 600;
  font-size: 16px;
}

.statusRow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
}

.registeredLabel {
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>
