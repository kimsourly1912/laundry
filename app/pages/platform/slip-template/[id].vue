<script setup lang="ts">
import { SvgTemplateEditor } from '~/features/svg-templates'

definePageMeta({ layout: 'platform', area: 'platform', permission: 'template:read', title: 'svgTemplates.edit' })
</script>

<template>
  <SvgTemplateEditor
    :id="String($route.params.id)"
    :key="String($route.params.id)"
  />
</template>
