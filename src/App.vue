<script setup lang="ts">
import CacheResetDialog from '@/components/layout/cache/CacheResetDialog.vue'
import { retry, startupError } from '@/lib/auth'
import ErrorView from '@/views/ErrorView.vue'
</script>

<template>
  <v-app>
    <error-view v-if="startupError" :message="startupError" show-retry @retry="retry" />
    <router-view v-else />
    <cache-reset-dialog />
    <VueQueryDevtools />
  </v-app>
</template>
