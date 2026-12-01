<script setup lang="ts">
import { platformNavigation } from '~/features/platform'
</script>

<template>
  <AppShell :links="platformNavigation">
    <slot />
  </AppShell>
</template>
