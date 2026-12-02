<script setup lang="ts">
/** The platform's More (D50): the exchange rate (D59), the account, appearance and sign-out. */
definePageMeta({ layout: 'platform', area: 'platform', title: 'more.title' })

const { can } = useSession()
const links = computed(() => can('rate:read') ? [{ label: 'exchangeRate.title', icon: 'i-lucide-banknote', to: '/platform/exchange-rate' }] : [])
</script>

<template>
  <MorePage :links="links" />
</template>
