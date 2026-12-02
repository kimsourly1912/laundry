<script setup lang="ts">
/**
 * Adds or edits one owner field in a bottom sheet (D51). Add offers a custom field, a built-in one
 * the app understands (the customer's phone, the slip's total: one each), or clothing from the
 * catalog; Edit changes or removes one field. Required is set on the list's rows only, and the
 * order in the list's Reorder mode, so the sheet keeps to what the field is.
 */
import type { FormError } from '@nuxt/ui'
import { intakeFieldId, INTAKE_GROUPS, INTAKE_ITEMS } from '#shared/slip/items'
import type { IntakeKind } from '#shared/slip/items'
import { SVG_FIELD_TYPES } from '#shared/contracts/svg-slip-template'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { fieldKeyFromLabel, isReservedKey, typeTaken } from '../template-fields'

const MAX_FIELDS = 60
const KEY_PATTERN = /^[a-z][a-z0-9_]{0,39}$/

const props = defineProps<{
  /** The field being edited; none to add. */
  index?: number
}>()
const open = defineModel<boolean>('open', { required: true })
const fields = defineModel<SvgSlipField[]>('fields', { required: true })
const { t } = useI18n()

const editing = computed(() => props.index !== undefined ? fields.value[props.index] : undefined)
const source = ref<'custom' | 'builtin' | 'catalog'>('custom')
const state = reactive({ label: '', type: 'text' as SvgSlipField['type'], key: '' })
const form = useTemplateRef('form')
useFormErrorRecheck(form)

const typeByIntake: Record<IntakeKind, SvgSlipField['type']> = { count: 'whole_number', weight: 'weight', checkbox: 'checkbox', text: 'text' }
/** The fields the app itself reads, one each per slip: added from Built-in, never as a custom type. */
const BUILTIN_TYPES: SvgSlipField['type'][] = ['phone', 'money']
/** A built-in field keeps its type; a custom one picks from the plain types. */
const types = computed(() => SVG_FIELD_TYPES
  .filter(type => editing.value && BUILTIN_TYPES.includes(editing.value.type) ? type === editing.value.type : !BUILTIN_TYPES.includes(type))
  .map(value => ({ value, label: t(`svgTemplates.types.${value}`) })))
const isBuiltin = computed(() => !!editing.value && BUILTIN_TYPES.includes(editing.value.type))

// Built-in: the phone and the total, while the slip has none.
const pickedBuiltin = ref<SvgSlipField['type'][]>([])
const builtins = computed(() => BUILTIN_TYPES
  .filter(type => !typeTaken(fields.value, type))
  .map(type => ({ value: type, label: t(`svgTemplates.builtin.${type}.label`), description: t(`svgTemplates.builtin.${type}.description`) })))
const full = computed(() => !editing.value && fields.value.length >= MAX_FIELDS)

// The catalog: clothing not on the slip yet, by group, with a search.
const search = ref('')
const picked = ref<string[]>([])
const sections = computed(() => {
  const query = search.value.toLowerCase()
  const available = INTAKE_ITEMS
    .filter(item => !fields.value.some(field => field.catalogKey === item.key))
    .filter(item => !query || item.label.toLowerCase().includes(query))
  return INTAKE_GROUPS
    .map(group => ({
      group,
      label: t(`platform.clothingCatalog.groups.${group}`),
      items: available.filter(item => item.group === group).map(item => ({ value: item.key, label: item.label })),
    }))
    .filter(section => section.items.length)
})
// One checkbox group per category, all feeding `picked`; picks hidden by the search stay picked.
function pickedIn(section: { items: { value: string }[] }) {
  return picked.value.filter(key => section.items.some(item => item.value === key))
}
function setPicked(section: { items: { value: string }[] }, keys: string[]) {
  picked.value = [...picked.value.filter(key => !section.items.some(item => item.value === key)), ...keys]
}

watch(open, (isOpen) => {
  if (!isOpen) return
  const field = editing.value
  Object.assign(state, field ? { label: field.label, type: field.type, key: field.key } : { label: '', type: 'text', key: '' })
  source.value = 'custom'
  search.value = ''
  picked.value = []
  pickedBuiltin.value = []
})

function validate(value: typeof state): FormError[] {
  const errors: FormError[] = []
  if (!value.label.trim()) errors.push({ name: 'label', message: t('svgTemplates.labelRequired') })
  const key = value.key.trim()
  if (key && !KEY_PATTERN.test(key)) errors.push({ name: 'key', message: t('svgTemplates.keyFormat') })
  else if (key && (isReservedKey(key) || fields.value.some((field, index) => index !== props.index && field.key === key))) {
    errors.push({ name: 'key', message: t('svgTemplates.keyTaken') })
  }
  return errors
}

function save() {
  const label = state.label.trim()
  const others = fields.value.filter((_, index) => index !== props.index).map(field => field.key)
  const key = state.key.trim() || fieldKeyFromLabel(label, others)
  const field = editing.value
  // A checkbox is ticked when it applies: it is never required (D51).
  const required = state.type !== 'checkbox' && (field?.required ?? false)
  if (field && props.index !== undefined) {
    fields.value.splice(props.index, 1, { ...field, label, type: state.type, required, key })
  }
  else {
    fields.value.push({ key, label, type: state.type, required })
  }
  open.value = false
}

function addPicked() {
  const room = MAX_FIELDS - fields.value.length
  for (const item of INTAKE_ITEMS.filter(item => picked.value.includes(item.key)).slice(0, room)) {
    const type = typeByIntake[item.kind]
    fields.value.push({ key: intakeFieldId(item), label: item.label, type, required: false, catalogKey: item.key })
  }
  open.value = false
}

function addBuiltin() {
  for (const type of BUILTIN_TYPES.filter(type => pickedBuiltin.value.includes(type) && !typeTaken(fields.value, type))) {
    if (fields.value.length >= MAX_FIELDS) break
    const label = t(`svgTemplates.builtin.${type}.label`)
    fields.value.push({ key: fieldKeyFromLabel(label, fields.value.map(field => field.key)), label, type, required: false })
  }
  open.value = false
}

function remove() {
  if (props.index === undefined) return
  fields.value.splice(props.index, 1)
  open.value = false
}

const sourceTabs = computed(() => [
  { label: t('svgTemplates.custom'), value: 'custom', icon: 'i-lucide-pencil-line' },
  { label: t('svgTemplates.builtinTab'), value: 'builtin', icon: 'i-lucide-sparkles' },
  { label: t('svgTemplates.fromCatalog'), value: 'catalog', icon: 'i-lucide-shirt' },
])
</script>

<template>
  <UDrawer
    v-model:open="open"
    :title="t(editing ? 'svgTemplates.editField' : 'svgTemplates.addField')"
    :description="t(editing ? 'svgTemplates.editFieldHint' : 'svgTemplates.addFieldHint')"
    :ui="{ content: 'mx-auto max-w-page', footer: '-mx-4 -mb-4 flex-row justify-end border-t border-default p-4' }"
  >
    <template #body>
      <div class="space-y-4">
        <UTabs
          v-if="!editing"
          v-model="source"
          :items="sourceTabs"
          :content="false"
          class="w-full"
        />
        <p
          v-if="full"
          class="text-sm text-muted"
        >
          {{ t('svgTemplates.fieldsFull', { max: MAX_FIELDS }) }}
        </p>
        <UForm
          v-else-if="source === 'custom' || editing"
          id="svg-field-form"
          ref="form"
          :state="state"
          :validate="validate"
          :validate-on="['input', 'change']"
          class="space-y-4"
          @submit="save"
          @error="focusFirstError"
        >
          <UFormField
            :label="t('svgTemplates.label')"
            name="label"
            required
          >
            <UInput
              v-model="state.label"
              :maxlength="60"
              class="w-full"
              data-testid="svg-field-label"
            />
          </UFormField>
          <UFormField
            :label="t('svgTemplates.type')"
            name="type"
            :help="editing?.catalogKey ? t('svgTemplates.typeFromCatalog') : isBuiltin ? t('svgTemplates.typeBuiltin') : undefined"
          >
            <USelect
              v-model="state.type"
              :items="types"
              :disabled="!!editing?.catalogKey || isBuiltin"
              class="w-full"
            />
          </UFormField>
          <UCollapsible>
            <template #default="{ open: advanced }">
              <UButton
                :label="t('svgTemplates.advanced')"
                trailing-icon="i-lucide-chevron-down"
                color="neutral"
                variant="link"
                class="px-0"
                :ui="{ trailingIcon: advanced ? 'rotate-180 transition-transform' : 'transition-transform' }"
              />
            </template>
            <template #content>
              <UFormField
                :label="t('svgTemplates.key')"
                name="key"
                :help="editing?.catalogKey ? t('svgTemplates.keyFromCatalog') : t('svgTemplates.keyHelp')"
                class="pt-2"
              >
                <UInput
                  v-model="state.key"
                  :disabled="!!editing?.catalogKey"
                  :maxlength="40"
                  :placeholder="t('svgTemplates.keyAuto')"
                  autocapitalize="off"
                  :spellcheck="false"
                  class="w-full font-mono"
                  data-testid="svg-field-key"
                />
              </UFormField>
            </template>
          </UCollapsible>
          <div
            v-if="editing && index !== undefined"
            class="border-t border-default pt-4"
          >
            <UButton
              :label="t('svgTemplates.remove')"
              icon="i-lucide-trash-2"
              color="error"
              variant="soft"
              @click="remove"
            />
          </div>
        </UForm>
        <template v-else-if="source === 'builtin'">
          <UCheckboxGroup
            v-if="builtins.length"
            v-model="pickedBuiltin"
            :items="builtins"
            variant="card"
            :ui="{ item: 'rounded-lg p-3' }"
            data-testid="svg-builtin-fields"
          />
          <p
            v-else
            class="text-sm text-muted"
          >
            {{ t('svgTemplates.builtinEmpty') }}
          </p>
        </template>
        <template v-else>
          <SearchInput
            v-model="search"
            :placeholder="t('svgTemplates.searchCatalog')"
            class="w-full"
          />
          <div class="-mx-4 max-h-[40vh] overflow-y-auto px-4">
            <div class="space-y-5">
              <UCheckboxGroup
                v-for="section in sections"
                :key="section.group"
                :model-value="pickedIn(section)"
                :items="section.items"
                :legend="section.label"
                variant="table"
                :ui="{ fieldset: 'grid grid-cols-2 gap-2', legend: 'mb-2 text-xs font-medium text-muted', item: 'rounded-lg p-3' }"
                @update:model-value="setPicked(section, $event)"
              />
            </div>
            <p
              v-if="!sections.length"
              class="py-2 text-sm text-muted"
            >
              {{ t('svgTemplates.catalogEmpty') }}
            </p>
          </div>
        </template>
      </div>
    </template>
    <template #footer>
      <UButton
        v-if="!full && (source === 'custom' || editing)"
        type="submit"
        form="svg-field-form"
        :label="t(editing ? 'svgTemplates.done' : 'svgTemplates.addThisField')"
      />
      <UButton
        v-else-if="!full && source === 'builtin'"
        :label="pickedBuiltin.length ? t('svgTemplates.addPicked', { count: pickedBuiltin.length }) : t('svgTemplates.addPickedNone')"
        :disabled="!pickedBuiltin.length"
        @click="addBuiltin"
      />
      <UButton
        v-else-if="!full"
        :label="picked.length ? t('svgTemplates.addPicked', { count: picked.length }) : t('svgTemplates.addPickedNone')"
        :disabled="!picked.length"
        @click="addPicked"
      />
    </template>
  </UDrawer>
</template>
