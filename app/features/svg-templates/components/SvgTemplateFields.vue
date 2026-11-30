<script setup lang="ts">
import { intakeFieldId, INTAKE_ITEMS } from '#shared/html-slip/items'
import type { IntakeKind } from '#shared/html-slip/items'
import { SVG_FIELD_TYPES, SVG_SYSTEM_FIELDS } from '#shared/contracts/svg-slip-template'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'

const fields = defineModel<SvgSlipField[]>({ required: true })
const { t } = useI18n()
const selected = ref<string>()
const types = computed(() => SVG_FIELD_TYPES.map(value => ({ value, label: t('svgTemplates.types.' + value) })))
const typeByIntake: Record<IntakeKind, SvgSlipField['type']> = {
  count: 'whole_number', weight: 'weight', checkbox: 'checkbox', text: 'text',
}
const catalog = computed(() => INTAKE_ITEMS.filter(item => !fields.value.some(field => field.catalogKey === item.key))
  .map(item => ({ value: item.key, label: item.label })))

function addCatalog() {
  const item = INTAKE_ITEMS.find(item => item.key === selected.value)
  if (!item || fields.value.length >= 60) return
  fields.value.push({ key: intakeFieldId(item), label: item.label, type: typeByIntake[item.kind], required: false, catalogKey: item.key })
  selected.value = undefined
}

function setKey(field: SvgSlipField) {
  if (field.key || !field.label.trim()) return
  const label = field.label.normalize('NFKD').toLowerCase()
  const base = label.replace(/^[^a-z]+/, '').replace(/[^a-z0-9]+/g, '_').replace(/_+$/, '').slice(0, 32) || 'field'
  const reserved = new Set([...SVG_SYSTEM_FIELDS, 'paid', 'constructor', 'prototype', ...fields.value.map(item => item.key)])
  let key = base
  let suffix = 2
  while (reserved.has(key)) key = base + '_' + suffix++
  field.key = key
}

function addField() {
  fields.value.push({ key: '', label: '', type: 'text', required: false })
}

function move(index: number, by: -1 | 1) {
  const other = fields.value[index + by]
  const current = fields.value[index]
  if (!other || !current) return
  fields.value.splice(Math.min(index, index + by), 2, ...(by === -1 ? [current, other] : [other, current]))
}
</script>

<template>
  <section
    class="space-y-4"
    :aria-label="t('svgTemplates.fields')"
  >
    <div class="flex flex-wrap items-end gap-2">
      <UFormField
        :label="t('svgTemplates.catalog')"
        class="min-w-48 flex-1"
      >
        <USelectMenu
          v-model="selected"
          :items="catalog"
          value-key="value"
          :placeholder="t('svgTemplates.chooseCatalog')"
          class="w-full"
        />
      </UFormField>
      <UButton
        :label="t('svgTemplates.addCatalog')"
        color="neutral"
        variant="outline"
        :disabled="!selected || fields.length >= 60"
        @click="addCatalog"
      />
      <UButton
        :label="t('svgTemplates.addCustom')"
        color="neutral"
        variant="outline"
        :disabled="fields.length >= 60"
        @click="addField"
      />
    </div>
    <p
      v-if="!fields.length"
      class="text-sm text-muted"
    >
      {{ t('svgTemplates.fieldsHint') }}
    </p>
    <ol
      v-else
      class="space-y-3"
    >
      <li
        v-for="(field, index) in fields"
        :key="index"
        class="space-y-3 rounded-lg border border-default p-3"
      >
        <div class="grid gap-2 sm:grid-cols-3">
          <UFormField :label="t('svgTemplates.label')">
            <UInput
              v-model="field.label"
              :maxlength="60"
              class="w-full"
              :data-testid="'svg-field-label-' + index"
              @blur="setKey(field)"
            />
          </UFormField>
          <UFormField :label="t('svgTemplates.key')">
            <UInput
              v-model="field.key"
              :disabled="!!field.catalogKey"
              :maxlength="40"
              class="w-full"
              :data-testid="'svg-field-key-' + index"
            />
          </UFormField>
          <UFormField :label="t('svgTemplates.type')">
            <USelect
              v-model="field.type"
              :items="types"
              :disabled="!!field.catalogKey"
              class="w-full"
            />
          </UFormField>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <UCheckbox
            v-model="field.required"
            :label="t('svgTemplates.required')"
          />
          <div class="flex gap-1">
            <UButton
              icon="i-lucide-arrow-up"
              :aria-label="t('svgTemplates.moveUp')"
              color="neutral"
              variant="ghost"
              :disabled="index === 0"
              @click="move(index, -1)"
            />
            <UButton
              icon="i-lucide-arrow-down"
              :aria-label="t('svgTemplates.moveDown')"
              color="neutral"
              variant="ghost"
              :disabled="index === fields.length - 1"
              @click="move(index, 1)"
            />
            <UButton
              icon="i-lucide-trash-2"
              :aria-label="t('svgTemplates.remove')"
              color="neutral"
              variant="ghost"
              @click="fields.splice(index, 1)"
            />
          </div>
        </div>
      </li>
    </ol>
  </section>
</template>
