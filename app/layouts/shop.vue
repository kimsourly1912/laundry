<script setup lang="ts">
import type { ShellLink } from '~/components/AppShell.vue'

/** The shop's tabs (D50): Today · New slip · Saved slips · More. */
const links: ShellLink[] = [
  { label: 'orders.today.title', icon: 'i-lucide-calendar-days', to: '/today' },
  { label: 'orders.new.title', icon: 'i-lucide-file-plus', to: '/' },
  { label: 'orders.list.nav', icon: 'i-lucide-receipt-text', to: '/orders' },
  { label: 'more.nav', icon: 'i-lucide-menu', to: '/more' },
]
</script>

<template>
  <AppShell :links="links">
    <slot />
  </AppShell>
</template>
