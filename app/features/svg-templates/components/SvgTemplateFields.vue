<script setup lang="ts">
/**
 * The template's owner fields, in fill order (D51). A row shows the label, the type and the Required
 * switch; tapping it opens the field's sheet. Reorder turns the rows into up/down controls, one tap
 * per step, until Done. A field the schema refuses says so on its row.
 */
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import SvgFieldSheet from './SvgFieldSheet.vue'

defineProps<{
  /** A message per field index, shown on its row. */
  problems: Record<number, string>
  /** A problem of the list as a whole (two fields with one key). */
  listProblem?: string
  readonly?: boolean
}>()
const fields = defineModel<SvgSlipField[]>({ required: true })
const { t } = useI18n()
const sheetOpen = ref(false)
const sheetIndex = ref<number>()
const reordering = ref(false)
/** The row just moved: it keeps a highlight so the eye can follow it. */
const moved = ref<string>()

function openSheet(index?: number) {
  sheetIndex.value = index
  sheetOpen.value = true
}

function setRequired(index: number, required: boolean) {
  const field = fields.value[index]
  if (field) fields.value.splice(index, 1, { ...field, required })
}

function move(index: number, to: number) {
  const [field] = fields.value.splice(index, 1)
  if (!field) return
  const target = Math.max(0, Math.min(fields.value.length, to))
  fields.value.splice(target, 0, field)
  moved.value = field.key
}

watch(() => fields.value.length, (length) => {
  if (length < 2) reordering.value = false
})
</script>

<template>
  <section
    class="space-y-3"
    :aria-label="t('svgTemplates.fields')"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="whitespace-nowrap text-sm font-medium text-highlighted">
        {{ t('svgTemplates.fieldsCount', { count: fields.length }) }}
      </h2>
      <div
        v-if="!readonly"
        class="flex flex-wrap gap-2"
      >
        <UButton
          v-if="fields.length > 1"
          :label="t(reordering ? 'svgTemplates.done' : 'svgTemplates.reorder')"
          :icon="reordering ? 'i-lucide-check' : 'i-lucide-arrow-up-down'"
          color="neutral"
          :variant="reordering ? 'solid' : 'soft'"
          @click="reordering = !reordering; moved = undefined"
        />
        <UButton
          v-if="!reordering"
          :label="t('svgTemplates.addField')"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          @click="openSheet()"
        />
      </div>
    </div>

    <p
      v-if="reordering"
      class="text-sm text-muted"
    >
      {{ t('svgTemplates.reorderHint') }}
    </p>
    <p
      v-else
      class="flex items-start gap-2 text-sm text-muted"
    >
      <UIcon
        name="i-lucide-sparkles"
        class="mt-0.5 size-4 shrink-0"
      />
      {{ t('svgTemplates.systemFields') }}
    </p>

    <UAlert
      v-if="listProblem"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :title="listProblem"
    />

    <UEmpty
      v-if="!fields.length"
      icon="i-lucide-list-plus"
      :title="t('svgTemplates.fieldsEmpty')"
      :description="t('svgTemplates.fieldsHint')"
    />
    <TransitionGroup
      v-else
      tag="ol"
      move-class="transition-transform duration-200 motion-reduce:transition-none"
      class="divide-y divide-default overflow-hidden rounded-lg border border-default"
    >
      <li
        v-for="(field, index) in fields"
        :key="field.key || 'new-' + index"
        class="flex min-h-14 items-center gap-3 pr-3"
        :class="{ 'bg-error/5': problems[index], 'bg-primary/10': reordering && moved === field.key }"
      >
        <template v-if="reordering">
          <span class="w-6 shrink-0 pl-3 text-xs text-dimmed tabular-nums">{{ index + 1 }}</span>
          <span class="min-w-0 flex-1 truncate py-2 text-sm font-medium text-highlighted">{{ field.label }}</span>
          <UButton
            icon="i-lucide-arrow-up-to-line"
            :aria-label="t('svgTemplates.moveTop', { label: field.label })"
            color="neutral"
            variant="ghost"
            :disabled="index === 0"
            @click="move(index, 0)"
          />
          <UButton
            icon="i-lucide-arrow-up"
            :aria-label="t('svgTemplates.moveUp', { label: field.label })"
            color="neutral"
            variant="outline"
            :disabled="index === 0"
            :data-testid="'svg-field-up-' + index"
            @click="move(index, index - 1)"
          />
          <UButton
            icon="i-lucide-arrow-down"
            :aria-label="t('svgTemplates.moveDown', { label: field.label })"
            color="neutral"
            variant="outline"
            :disabled="index === fields.length - 1"
            @click="move(index, index + 1)"
          />
        </template>
        <template v-else>
          <button
            type="button"
            class="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2 pl-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-default"
            :disabled="readonly"
            :data-testid="'svg-field-' + index"
            @click="openSheet(index)"
          >
            <span
              class="truncate text-sm font-medium"
              :class="field.label ? 'text-highlighted' : 'text-muted'"
            >
              {{ field.label || t('svgTemplates.untitled') }}
            </span>
            <span class="text-xs text-muted">
              {{ t(`svgTemplates.types.${field.type}`) }}<template v-if="field.catalogKey"> · {{ t('svgTemplates.catalogItem') }}</template>
            </span>
            <span
              v-if="problems[index]"
              class="mt-0.5 flex items-center gap-1 text-xs text-error"
            >
              <UIcon
                name="i-lucide-circle-alert"
                class="size-3.5 shrink-0"
              />
              {{ problems[index] }}
            </span>
          </button>
          <USwitch
            v-if="field.type !== 'checkbox'"
            :model-value="field.required"
            :label="t('svgTemplates.required')"
            :disabled="readonly"
            size="sm"
            :ui="{ root: 'shrink-0 flex-row-reverse gap-2', label: 'text-xs font-normal text-muted' }"
            :aria-label="t('svgTemplates.requiredFor', { label: field.label })"
            :data-testid="'svg-field-required-' + index"
            @update:model-value="setRequired(index, $event)"
          />
          <span
            v-else
            class="shrink-0 text-xs text-dimmed"
          >{{ t('common.optional') }}</span>
        </template>
      </li>
    </TransitionGroup>

    <SvgFieldSheet
      v-model:open="sheetOpen"
      v-model:fields="fields"
      :index="sheetIndex"
    />
  </section>
</template>
