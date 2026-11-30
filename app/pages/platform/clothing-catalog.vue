<script setup lang="ts">
import { ClothingCatalogPage } from '~/features/platform'

definePageMeta({ layout: 'platform', area: 'platform', permission: 'template:read', title: 'platform.nav.clothingCatalog' })
</script>

<template>
  <ClothingCatalogPage />
</template>
