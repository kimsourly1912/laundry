<script setup lang="ts">
/**
 * The owner's slip form (D53), shared by New slip and the template editor's Try it: the fields in
 * counter order by section (customer, laundry by catalog group, services, notes, total), counts and
 * weights as one list per section (name left, − / + right) with a running total, services as chips. Each field keeps \`data-field\` so a
 * page can find and focus the first problem in page order. With the shop's prices, Total adds itself
 * up (D56) until the owner types over it.
 */
import type { TotalSource } from '#shared/contracts/orders'
import type { SlipDesign, SlipShop } from '#shared/contracts/slip-design'
import { svgTemplateFields } from '#shared/slip/svg-template-design'
import { slipTotal, unpricedFieldKeys } from '#shared/slip/total'
import type { FillProblems, SlipFill } from '#shared/slip/values'
import { fillSections, fillTotals, problemKey } from '~/features/slip-fill'
import type { FillSection } from '~/features/slip-fill'
import SlipFieldEditor from './SlipFieldEditor.vue'

const props = defineProps<{
  design: SlipDesign
  /** Problems to show (empty until the owner tries to save). */
  problems: FillProblems
  serverErrors: Record<string, string>
  /** The shop's prices in cents by item key (D56, D59). Without them, Total is typed only. */
  prices?: ReadonlyMap<string, number>
  /** What Total is in: dollars for every new slip (D59). */
  currency: SlipShop['currency']
  /** The platform's riel per dollar (D59): Total shows its riel figure. */
  rate?: number | null
}>()
const fill = defineModel<SlipFill>({ required: true })
/** `calculated` while Total follows the prices; `manual` once the owner types over it. */
const totalSource = defineModel<TotalSource>('totalSource', { default: 'manual' })
const { t } = useI18n()
const sections = computed(() => fillSections(props.design))

/** A slip without a Total field has no total, whatever the prices (the server's `orderPricing` agrees). */
const total = computed(() => {
  const fields = svgTemplateFields(props.design)
  if (!props.prices || !fields.some(field => field.type === 'money')) return null
  return slipTotal({ fields, prices: props.prices, values: fill.value.values })
})
/** Each entered item without a price is marked "No price" (D56); never without prices (Try it). */
const unpriced = computed(() => props.prices
  ? unpricedFieldKeys({ fields: svgTemplateFields(props.design), prices: props.prices, values: fill.value.values })
  : new Set<string>())
// A calculated Total follows every change to the counts and the prices.
watch([() => total.value?.amount, totalSource], ([amount, source]) => {
  if (source === 'calculated' && amount !== undefined && fill.value.amount !== amount) fill.value = { ...fill.value, amount }
}, { immediate: true })
function useCalculated() {
  totalSource.value = 'calculated'
}

/** Laundry sections show what's entered so far: "4 pcs", "3.5 kg". */
const ITEM_SECTIONS = new Set(['weight', 'tops', 'bottoms', 'formal', 'small', 'bedding', 'home', 'other', 'otherItems'])

function totalOf(section: FillSection) {
  if (!ITEM_SECTIONS.has(section.id)) return undefined
  const { pieces, kg } = fillTotals(section.steps, fill.value)
  const parts = [pieces ? t('slipFill.pieces', { count: pieces }, pieces) : '', kg ? t('slipFill.kilograms', { count: kg }) : ''].filter(Boolean)
  return parts.join(' · ') || undefined
}

function hasProblem(section: FillSection) {
  return section.steps.some(step => props.problems[problemKey(step)] || props.serverErrors[problemKey(step)])
}

function layoutOf(section: FillSection) {
  if (section.id === 'services') return 'chips'
  return section.steps.every(step => step.kind === 'number') ? 'list' : 'rows'
}
</script>

<template>
  <div
    class="space-y-6"
    data-testid="slip-form"
  >
    <section
      v-for="section in sections"
      :key="section.id"
      :aria-labelledby="'fill-section-' + section.id"
      class="space-y-2"
      :data-section="section.id"
    >
      <header class="flex items-baseline justify-between gap-3">
        <h3
          :id="'fill-section-' + section.id"
          class="flex items-center gap-1.5 font-semibold"
          :class="hasProblem(section) ? 'text-error' : 'text-highlighted'"
        >
          <UIcon
            v-if="hasProblem(section)"
            name="i-lucide-circle-alert"
            class="size-4"
          />
          {{ t(`slipFill.sections.${section.id}`) }}
        </h3>
        <span
          v-if="totalOf(section)"
          class="text-sm font-medium text-highlighted tabular-nums"
          :data-testid="'section-total-' + section.id"
        >{{ totalOf(section) }}</span>
      </header>

      <ul
        v-if="layoutOf(section) === 'list'"
        class="divide-y divide-default overflow-hidden rounded-lg border border-default"
      >
        <li
          v-for="step in section.steps"
          :key="step.key"
        >
          <SlipFieldEditor
            v-model="fill"
            :selected-key="step.key"
            :design="design"
            :currency="currency"
            :rate="rate"
            :problems="problems"
            :server-errors="serverErrors"
            :total="total"
            :total-source="totalSource"
            :no-price="unpriced.has(step.key)"
            layout="item"
            plain
            @typed-amount="totalSource = 'manual'"
            @use-calculated="useCalculated"
          />
        </li>
      </ul>
      <div
        v-else-if="layoutOf(section) === 'chips'"
        class="flex flex-wrap gap-2"
      >
        <SlipFieldEditor
          v-for="step in section.steps"
          :key="step.key"
          v-model="fill"
          :selected-key="step.key"
          :design="design"
          :currency="currency"
          :rate="rate"
          :problems="problems"
          :server-errors="serverErrors"
          :total="total"
          :total-source="totalSource"
          :no-price="unpriced.has(step.key)"
          :layout="step.kind === 'checkbox' ? 'chip' : 'row'"
          plain
          @typed-amount="totalSource = 'manual'"
          @use-calculated="useCalculated"
        />
      </div>
      <div
        v-else
        class="space-y-3"
      >
        <SlipFieldEditor
          v-for="step in section.steps"
          :key="step.key"
          v-model="fill"
          :selected-key="step.key"
          :design="design"
          :currency="currency"
          :rate="rate"
          :problems="problems"
          :server-errors="serverErrors"
          :total="total"
          :total-source="totalSource"
          :no-price="unpriced.has(step.key)"
          layout="row"
          plain
          @typed-amount="totalSource = 'manual'"
          @use-calculated="useCalculated"
        />
      </div>
    </section>
  </div>
</template>
