<script setup lang="ts">
import CacheResetDialog from '@/components/layout/CacheResetDialog.vue'
</script>

<template>
  <v-app>
    <router-view />
    <cache-reset-dialog />
    <VueQueryDevtools />
  </v-app>
</template>
