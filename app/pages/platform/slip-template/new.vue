<script setup lang="ts">
import { SvgTemplateEditor } from '~/features/svg-templates'

definePageMeta({ layout: 'platform', area: 'platform', permission: 'template:write', title: 'svgTemplates.create' })
</script>

<template>
  <SvgTemplateEditor />
</template>
