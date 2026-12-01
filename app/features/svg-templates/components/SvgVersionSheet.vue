<script setup lang="ts">
/**
 * One published version, read-only (D52): its paper with sample values and its fields. The editor
 * adds Copy to editor; the shop's template picker opens it to check a version before activating.
 */
import type { SvgTemplateVersionDetail } from '#shared/contracts/svg-slip-template'
import { drawNativeSvg, inspectNativeSvg } from '#shared/slip/native-svg'
import { fillData, useSlipText } from '~/features/slip-fill'
import { sampleFill } from '../template-fields'

const props = defineProps<{
  templateId: string
  versionId?: string
  /** Shows Copy to editor. */
  copyable?: boolean
}>()
const emit = defineEmits<{ copy: [version: SvgTemplateVersionDetail] }>()
const open = defineModel<boolean>('open', { required: true })
const { t } = useI18n()
const version = useApiQuery(
  () => 'svg-templates:version:' + (props.versionId ?? 'none'),
  () => props.versionId ? apiFetch<SvgTemplateVersionDetail>(`/platform/slip-templates/${props.templateId}/versions/${props.versionId}`) : Promise.resolve(null),
)
const text = useSlipText(() => open.value)
const markup = computed(() => {
  const detail = version.data.value
  if (!detail || !text.text.value) return undefined
  const drawing = inspectNativeSvg(detail.svg, detail.fields).drawing
  if (!drawing) return undefined
  const data = fillData(sampleFill(detail.fields, t('svgTemplates.sampleText')), {
    number: 42,
    date: '2026-11-30',
    shop: { name: t('svgTemplates.sampleShop'), currency: 'KHR', phone: null, address: null, logoImageId: null },
  })
  return drawNativeSvg({ drawing, fields: detail.fields, data, text: text.text.value })
})
const picture = ref<string>()
watch(markup, (value, _, onCleanup) => {
  picture.value = undefined
  if (!value || !import.meta.client) return
  const url = URL.createObjectURL(new Blob([value], { type: 'image/svg+xml' }))
  picture.value = url
  onCleanup(() => URL.revokeObjectURL(url))
}, { immediate: true })
</script>

<template>
  <UDrawer
    v-model:open="open"
    :title="version.data.value ? t('svgTemplates.versions.viewTitle', { version: version.data.value.number }) : t('svgTemplates.versions.viewLoading')"
    :description="version.data.value ? t('svgTemplates.versions.publishedOn', { date: formatDate(version.data.value.publishedAt) }) : undefined"
    :ui="{ content: 'mx-auto max-w-page', footer: 'flex-row justify-end' }"
  >
    <template #body>
      <PageLoadError
        v-if="version.error.value"
        :error="version.error.value"
        @retry="version.refresh()"
      />
      <div
        v-else-if="version.data.value"
        class="space-y-4"
      >
        <img
          v-if="picture"
          :src="picture"
          :alt="t('svgTemplates.paperPreview')"
          class="max-h-[40vh] w-full rounded-lg border border-default bg-white object-contain"
          data-testid="svg-version-preview"
        >
        <USkeleton
          v-else
          class="h-40 w-full"
        />
        <section class="space-y-2">
          <h3 class="text-sm font-medium text-highlighted">
            {{ t('svgTemplates.fieldsCount', { count: version.data.value.fields.length }) }}
          </h3>
          <ol class="divide-y divide-default rounded-lg border border-default">
            <li
              v-for="field in version.data.value.fields"
              :key="field.key"
              class="flex items-center justify-between gap-3 px-3 py-2 text-sm"
            >
              <span class="min-w-0 truncate text-highlighted">{{ field.label }}</span>
              <span class="shrink-0 text-xs text-muted">
                {{ t(`svgTemplates.types.${field.type}`) }}<template v-if="field.required"> · {{ t('svgTemplates.required') }}</template>
              </span>
            </li>
          </ol>
        </section>
      </div>
      <USkeleton
        v-else
        class="h-60 w-full"
      />
    </template>
    <template
      v-if="copyable && version.data.value"
      #footer
    >
      <UButton
        :label="t('svgTemplates.versions.copyToEditor')"
        icon="i-lucide-copy-plus"
        color="neutral"
        variant="outline"
        @click="emit('copy', version.data.value); open = false"
      />
    </template>
  </UDrawer>
</template>
