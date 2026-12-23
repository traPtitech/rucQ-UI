<script setup lang="ts">
import CacheResetDialog from '@/components/layout/cache/CacheResetDialog.vue'
import { startupError } from '@/lib/startup'
import StartupErrorView from '@/views/StartupErrorView.vue'
</script>

<template>
  <v-app>
    <startup-error-view v-if="startupError" />
    <router-view v-else />
    <cache-reset-dialog />
    <VueQueryDevtools />
  </v-app>
</template>
