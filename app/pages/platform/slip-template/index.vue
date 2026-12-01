<script setup lang="ts">
import { SvgTemplateList } from '~/features/svg-templates'

definePageMeta({ layout: 'platform', area: 'platform', permission: 'template:read', title: 'platform.nav.templates' })
</script>

<template>
  <SvgTemplateList />
</template>
