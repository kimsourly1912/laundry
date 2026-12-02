<script setup lang="ts">
import { ShopProfilePage } from '~/features/shop-settings'

definePageMeta({ layout: 'shop', area: 'shop', permission: 'shop:update', title: 'shopProfile.title' })
</script>

<template>
  <ShopProfilePage />
</template>
