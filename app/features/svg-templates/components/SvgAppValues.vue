<script setup lang="ts">
/**
 * What the app prints on this slip (D57): the shop's profile, the slip's number and date, the total
 * in each currency. The platform ticks only what this slip has; the AI prompt offers only those, and
 * the SVG check asks for a binding for each. A total in ៛ or $ needs the template's Total field.
 */
import { SVG_TOTAL_VALUES } from '#shared/contracts/svg-slip-template'
import type { SvgAppValue } from '#shared/contracts/svg-slip-template'

const props = defineProps<{
  /** The template has a Total field: the totals in ៛ and $ can print beside it. */
  hasTotal: boolean
  error?: string
  readonly?: boolean
}>()
const appValues = defineModel<SvgAppValue[]>({ required: true })
const { t } = useI18n()

const GROUPS: { id: string, values: SvgAppValue[] }[] = [
  { id: 'shop', values: ['shop_name', 'shop_phone', 'shop_phone_2', 'shop_address', 'shop_contact', 'shop_note'] },
  { id: 'slip', values: ['slip_number', 'slip_date'] },
  { id: 'total', values: ['total_khr', 'total_usd'] },
]
const groups = computed(() => GROUPS.map(group => ({
  id: group.id,
  items: group.values.map(value => ({
    value,
    label: t(`svgTemplates.appValues.${value}`),
    disabled: props.readonly || (SVG_TOTAL_VALUES.includes(value) && !props.hasTotal && !appValues.value.includes(value)),
  })),
})))

/** One group's ticks; the others are kept, in the app's order. */
function groupModel(values: SvgAppValue[]) {
  return computed({
    get: () => appValues.value.filter(value => values.includes(value)),
    set: (picked: SvgAppValue[]) => {
      const others = appValues.value.filter(value => !values.includes(value))
      const order = GROUPS.flatMap(group => group.values)
      appValues.value = [...others, ...picked].sort((a, b) => order.indexOf(a) - order.indexOf(b))
    },
  })
}
const models = Object.fromEntries(GROUPS.map(group => [group.id, groupModel(group.values)]))
</script>

<template>
  <section
    class="space-y-3"
    aria-labelledby="app-values-title"
    data-testid="app-values"
  >
    <div class="space-y-1">
      <h2
        id="app-values-title"
        class="text-sm font-medium text-highlighted"
      >
        {{ t('svgTemplates.appValuesTitle', { count: appValues.length }) }}
      </h2>
      <p class="text-sm text-muted">
        {{ t('svgTemplates.appValuesHint') }}
      </p>
    </div>
    <div class="grid gap-4 rounded-lg border border-default p-4 sm:grid-cols-3">
      <UCheckboxGroup
        v-for="group in groups"
        :key="group.id"
        v-model="models[group.id]!.value"
        :legend="t(`svgTemplates.appValueGroups.${group.id}`)"
        :items="group.items"
        :data-testid="'app-values-' + group.id"
      />
    </div>
    <p
      v-if="!hasTotal"
      class="text-xs text-dimmed"
    >
      {{ t('svgTemplates.appValuesTotalHint') }}
    </p>
    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :title="error"
    />
  </section>
</template>
