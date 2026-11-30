<script setup lang="ts">
import type { Page } from '#shared/contracts/common'
import type { ActiveSvgTemplate, SvgTemplateListItem } from '#shared/contracts/svg-slip-template'

const props = defineProps<{ shopId: string }>()
const { t } = useI18n()
const { can } = useSession()
const page = ref(1)
const pageSize = 20
const selected = ref<string>()
const active = useApiQuery(() => 'platform:active-slip-template:' + props.shopId, () => apiFetch<{ active: ActiveSvgTemplate | null }>('/platform/shops/' + props.shopId + '/slip-template'))
const templates = useApiQuery('svg-templates:published', () => apiFetch<Page<SvgTemplateListItem>>('/platform/slip-templates/published', { query: { page: page.value, pageSize } }), { watch: [page] })
const choices = computed(() => (templates.data.value?.items ?? []).flatMap(item => item.published
  ? [{ label: t('svgTemplates.option', { name: item.name, version: item.published.number }), value: item.published.id }]
  : []))
const activate = useMutation((versionId: string) => apiFetch<{ active: ActiveSvgTemplate }>('/platform/shops/' + props.shopId + '/slip-template', {
  method: 'PUT',
  body: { versionId, activeVersionId: active.data.value?.active?.id ?? null },
}), { success: () => t('svgTemplates.activated') })

async function onActivate() {
  if (!selected.value || !active.data.value) return
  const result = await activate.execute(selected.value)
  if (result.ok) {
    active.data.value = result.data
    selected.value = undefined
  }
  else if (result.error.code === 'VERSION_CONFLICT') {
    selected.value = undefined
    await active.refresh()
  }
}
</script>

<template>
  <UPageCard
    :title="t('svgTemplates.activeTitle')"
    :description="t('svgTemplates.activeHint')"
    variant="subtle"
  >
    <PageLoadError
      v-if="active.error.value"
      :error="active.error.value"
      @retry="active.refresh()"
    />
    <USkeleton
      v-else-if="!active.data.value"
      class="h-10"
    />
    <p
      v-else
      class="text-sm"
      data-testid="active-slip-template"
    >
      {{ active.data.value.active
        ? t('svgTemplates.option', { name: active.data.value.active.name, version: active.data.value.active.number })
        : t('svgTemplates.notActive') }}
    </p>
    <div
      v-if="active.data.value && can('template:write') && can('shop:update')"
      class="space-y-3"
    >
      <PageLoadError
        v-if="templates.error.value"
        :error="templates.error.value"
        @retry="templates.refresh()"
      />
      <USkeleton
        v-else-if="templates.loading.value"
        class="h-10"
      />
      <UButton
        v-else-if="!choices.length"
        :label="t('svgTemplates.openLibrary')"
        to="/platform/slip-template"
        color="neutral"
        variant="outline"
      />
      <template v-else>
        <div class="flex flex-wrap items-end gap-2">
          <UFormField
            :label="t('svgTemplates.publishedTemplate')"
            class="min-w-48 flex-1"
          >
            <USelect
              v-model="selected"
              :items="choices"
              class="w-full"
              :disabled="activate.pending.value"
              data-testid="published-slip-template"
            />
          </UFormField>
          <UButton
            :label="t('svgTemplates.activate')"
            :disabled="!selected || selected === active.data.value.active?.id"
            :loading="activate.pending.value"
            @click="onActivate"
          />
        </div>
        <UPagination
          v-if="templates.data.value && templates.data.value.total > pageSize"
          v-model:page="page"
          :total="templates.data.value.total"
          :items-per-page="pageSize"
        />
      </template>
    </div>
  </UPageCard>
</template>
