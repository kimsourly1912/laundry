<script setup lang="ts">
/**
 * Changes the version a shop uses (D52): pick a published template, then one of its versions
 * (newest first; an earlier one is a rollback), and activate it. View shows a version before
 * choosing. The shop's saved slips keep their own version.
 */
import type { Page } from '#shared/contracts/common'
import type { ActiveSvgTemplate, SvgTemplateListItem, SvgTemplateVersionItem } from '#shared/contracts/svg-slip-template'
import SvgVersionSheet from './SvgVersionSheet.vue'

const props = defineProps<{
  shopId: string
  shopName: string
  active: ActiveSvgTemplate | null
  /** A version chosen on open (the card's Activate vN): the sheet is its confirm. */
  preselect?: string
}>()
const emit = defineEmits<{ activated: [active: ActiveSvgTemplate], conflict: [] }>()
const open = defineModel<boolean>('open', { required: true })
const { t } = useI18n()

const templateId = ref<string>()
const versionId = ref<string>()
const viewing = ref<string>()
const viewOpen = ref(false)
const templates = useApiQuery('svg-templates:published', () => apiFetch<Page<SvgTemplateListItem>>('/platform/slip-templates/published', { query: { page: 1, pageSize: 100 } }))
const versions = useApiQuery(
  () => 'svg-templates:versions:' + (templateId.value ?? 'none'),
  () => templateId.value ? apiFetch<{ items: SvgTemplateVersionItem[] }>(`/platform/slip-templates/${templateId.value}/versions`) : Promise.resolve(null),
)
const chosen = computed(() => versions.data.value?.items.find(version => version.id === versionId.value))
const chosenTemplate = computed(() => templates.data.value?.items.find(item => item.id === templateId.value))

watch(open, async (isOpen) => {
  if (!isOpen) return
  templateId.value = props.active?.templateId
  await nextTick()
  versionId.value = props.preselect
})
watch(templateId, (next, previous) => {
  if (previous !== undefined) versionId.value = undefined
})

const activate = useMutation((id: string) => apiFetch<{ active: ActiveSvgTemplate }>(`/platform/shops/${props.shopId}/slip-template`, {
  method: 'PUT',
  body: { versionId: id, activeVersionId: props.active?.id ?? null },
}), { invalidate: ['svg-templates'], success: () => t('svgTemplates.activated') })

async function confirm() {
  if (!chosen.value) return
  const result = await activate.execute(chosen.value.id)
  if (result.ok) {
    emit('activated', result.data.active)
    open.value = false
  }
  else if (result.error.code === 'VERSION_CONFLICT') {
    emit('conflict')
    open.value = false
  }
}

function view(id: string) {
  viewing.value = id
  viewOpen.value = true
}
</script>

<template>
  <UDrawer
    v-model:open="open"
    :title="t('svgTemplates.shop.changeTitle')"
    :description="t('svgTemplates.shop.changeHint', { shop: shopName })"
    :dismissible="!activate.pending.value"
    :ui="{ content: 'mx-auto max-w-page', footer: 'flex-col items-stretch gap-2' }"
  >
    <template #body>
      <div class="space-y-5">
        <PageLoadError
          v-if="templates.error.value"
          :error="templates.error.value"
          @retry="templates.refresh()"
        />
        <USkeleton
          v-else-if="!templates.data.value"
          class="h-24 w-full"
        />
        <UEmpty
          v-else-if="!templates.data.value.items.length"
          icon="i-lucide-receipt-text"
          :title="t('svgTemplates.shop.noTemplates')"
          :actions="[{ label: t('svgTemplates.openLibrary'), to: '/platform/slip-template', color: 'neutral', variant: 'outline' }]"
        />
        <template v-else>
          <UFormField :label="t('svgTemplates.shop.template')">
            <USelectMenu
              v-model="templateId"
              :items="templates.data.value.items.map(item => ({ label: item.name, value: item.id }))"
              value-key="value"
              :search-input="{ placeholder: t('svgTemplates.shop.searchTemplates') }"
              :placeholder="t('svgTemplates.selectTemplate')"
              class="w-full"
              data-testid="shop-template-select"
            />
          </UFormField>

          <section
            v-if="templateId"
            class="space-y-2"
          >
            <h3 class="text-sm font-medium text-highlighted">
              {{ t('svgTemplates.shop.version') }}
            </h3>
            <USkeleton
              v-if="!versions.data.value"
              class="h-20 w-full"
            />
            <div
              v-else
              role="radiogroup"
              :aria-label="t('svgTemplates.shop.version')"
              class="divide-y divide-default overflow-hidden rounded-lg border border-default"
            >
              <div
                v-for="(version, index) in versions.data.value.items"
                :key="version.id"
                class="flex items-center gap-2 pr-2"
                :class="{ 'bg-primary/10': versionId === version.id }"
              >
                <button
                  type="button"
                  role="radio"
                  :aria-checked="versionId === version.id"
                  :disabled="version.id === active?.id"
                  class="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2 pl-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-default"
                  :data-testid="'shop-version-' + version.number"
                  @click="versionId = version.id"
                >
                  <UIcon
                    :name="versionId === version.id ? 'i-lucide-circle-dot' : 'i-lucide-circle'"
                    class="size-4 shrink-0"
                    :class="versionId === version.id ? 'text-primary' : 'text-dimmed'"
                  />
                  <span class="font-medium text-highlighted">v{{ version.number }}</span>
                  <span class="text-xs text-muted">{{ formatDate(version.publishedAt) }}</span>
                  <UBadge
                    v-if="version.id === active?.id"
                    :label="t('svgTemplates.shop.current')"
                    color="success"
                    variant="subtle"
                    size="sm"
                  />
                  <UBadge
                    v-else-if="index === 0"
                    :label="t('svgTemplates.versions.latest')"
                    color="primary"
                    variant="subtle"
                    size="sm"
                  />
                </button>
                <UButton
                  :label="t('svgTemplates.versions.view')"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  @click="view(version.id)"
                />
              </div>
            </div>
          </section>
        </template>
      </div>
    </template>
    <template #footer>
      <p
        v-if="chosen"
        class="text-sm text-muted"
        role="status"
      >
        {{ active && chosen.number < active.number && chosenTemplate?.id === active.templateId
          ? t('svgTemplates.shop.rollbackNote', { shop: shopName, version: chosen.number })
          : t('svgTemplates.shop.activateNote', { shop: shopName, version: chosen.number }) }}
      </p>
      <UButton
        :label="chosen ? t('svgTemplates.shop.activateVersion', { version: chosen.number }) : t('svgTemplates.shop.pickVersion')"
        :disabled="!chosen"
        :loading="activate.pending.value"
        class="justify-center"
        data-testid="shop-activate"
        @click="confirm"
      />
    </template>
  </UDrawer>
  <SvgVersionSheet
    v-if="templateId"
    v-model:open="viewOpen"
    :template-id="templateId"
    :version-id="viewing"
  />
</template>
