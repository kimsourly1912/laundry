<script setup lang="ts">
/**
 * The Versions tab (D52): every published version, newest first, with the shops on it. Publishing
 * never moves a shop; Move N shops to vLatest does, in one write, after a confirm that names them.
 */
import type { SvgTemplateVersionDetail, SvgTemplateVersionItem } from '#shared/contracts/svg-slip-template'
import SvgVersionSheet from './SvgVersionSheet.vue'

const props = defineProps<{
  templateId: string
  versions?: SvgTemplateVersionItem[]
  editable: boolean
}>()
const emit = defineEmits<{ copy: [version: SvgTemplateVersionDetail], changed: [] }>()
const { t } = useI18n()
const { can } = useSession()
const canMove = computed(() => props.editable && can('shop:update'))
const latest = computed(() => props.versions?.[0])
const viewing = ref<string>()
const viewOpen = ref(false)
const moving = ref<SvgTemplateVersionItem>()

function view(id: string) {
  viewing.value = id
  viewOpen.value = true
}

const move = useMutation((from: SvgTemplateVersionItem) => apiFetch<{ items: SvgTemplateVersionItem[] }>(
  `/platform/slip-templates/${props.templateId}/versions/${latest.value!.id}/shops`,
  { method: 'PUT', body: { shops: from.shops.map(shop => ({ shopId: shop.id, activeVersionId: from.id })) } },
), {
  invalidate: ['platform'],
  success: () => t('svgTemplates.versions.moved', { count: moving.value?.shops.length ?? 0, version: latest.value?.number ?? 0 }, moving.value?.shops.length ?? 0),
})

async function confirmMove() {
  if (!moving.value) return
  await move.execute(moving.value)
  moving.value = undefined
  // Moved or refused because a shop changed meanwhile: either way, show the shops as they are now.
  emit('changed')
}
</script>

<template>
  <div class="space-y-4">
    <p class="flex items-start gap-2 text-sm text-muted">
      <UIcon
        name="i-lucide-info"
        class="mt-0.5 size-4 shrink-0"
      />
      {{ t('svgTemplates.versions.hint') }}
    </p>
    <USkeleton
      v-if="!versions"
      class="h-32 w-full"
    />
    <UEmpty
      v-else-if="!versions.length"
      icon="i-lucide-history"
      :title="t('svgTemplates.versions.empty')"
      :description="t('svgTemplates.versions.emptyHint')"
    />
    <ol
      v-else
      class="space-y-3"
    >
      <li
        v-for="version in versions"
        :key="version.id"
        class="space-y-3 rounded-lg border p-4"
        :class="version.id === latest?.id ? 'border-primary/40 bg-primary/5' : 'border-default'"
        :data-testid="'svg-version-' + version.number"
      >
        <div class="flex items-center gap-2">
          <span class="text-base font-semibold text-highlighted">v{{ version.number }}</span>
          <UBadge
            v-if="version.id === latest?.id"
            :label="t('svgTemplates.versions.latest')"
            color="primary"
            variant="subtle"
            size="sm"
          />
          <span class="ml-auto text-xs text-muted">{{ formatDate(version.publishedAt) }}</span>
          <UButton
            :label="t('svgTemplates.versions.view')"
            icon="i-lucide-eye"
            color="neutral"
            variant="ghost"
            size="sm"
            @click="view(version.id)"
          />
        </div>
        <div
          v-if="version.shops.length"
          class="flex flex-wrap gap-1.5"
        >
          <UButton
            v-for="shop in version.shops"
            :key="shop.id"
            :label="shop.name"
            :to="'/platform/shops/' + shop.id"
            icon="i-lucide-store"
            color="neutral"
            variant="soft"
            size="xs"
          />
        </div>
        <p
          v-else
          class="text-sm text-muted"
        >
          {{ t('svgTemplates.versions.noShops') }}
        </p>
        <UButton
          v-if="canMove && version.shops.length && version.id !== latest?.id"
          :label="t('svgTemplates.versions.moveShops', { version: latest?.number ?? 0 })"
          icon="i-lucide-arrow-up-circle"
          color="neutral"
          variant="outline"
          :data-testid="'svg-version-move-' + version.number"
          @click="moving = version"
        />
      </li>
    </ol>

    <SvgVersionSheet
      v-model:open="viewOpen"
      :template-id="templateId"
      :version-id="viewing"
      :copyable="editable"
      @copy="emit('copy', $event)"
    />
    <UModal
      :open="Boolean(moving)"
      :title="t('svgTemplates.versions.moveTitle', { count: moving?.shops.length ?? 0, version: latest?.number ?? 0 }, moving?.shops.length ?? 0)"
      :description="t('svgTemplates.versions.moveHint', { version: latest?.number ?? 0 })"
      :dismissible="!move.pending.value"
      @update:open="open => { if (!open) moving = undefined }"
    >
      <template #body>
        <ul class="space-y-1 text-sm">
          <li
            v-for="shop in moving?.shops ?? []"
            :key="shop.id"
            class="flex items-center gap-2"
          >
            <UIcon
              name="i-lucide-store"
              class="size-4 text-muted"
            />
            <span class="text-highlighted">{{ shop.name }}</span>
            <span class="text-muted">v{{ moving?.number }} → v{{ latest?.number }}</span>
          </li>
        </ul>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            :label="t('common.actions.cancel')"
            color="neutral"
            variant="ghost"
            :disabled="move.pending.value"
            @click="moving = undefined"
          />
          <UButton
            :label="t('svgTemplates.versions.moveConfirm', { version: latest?.number ?? 0 })"
            :loading="move.pending.value"
            data-testid="confirm-move"
            @click="confirmMove"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
