<script setup lang="ts">
/**
 * The owner's slip form (D53), shared by New slip and the template editor's Try it: the fields in
 * counter order by section (customer, laundry by catalog group, services, notes, total), counts as
 * tiles with a running total per section, services as chips. Each field keeps \`data-field\` so a
 * page can find and focus the first problem in page order. With the shop's prices, Total adds itself
 * up (D56) until the owner types over it.
 */
import type { TotalSource } from '#shared/contracts/orders'
import type { SlipDesign, SlipShop } from '#shared/contracts/slip-design'
import { svgTemplateFields } from '#shared/slip/svg-template-design'
import { slipTotal, unpricedFieldKeys } from '#shared/slip/total'
import type { FillProblems, SlipFill } from '#shared/slip/values'
import { fillSections, fillTotals, isCountStep, problemKey } from '~/features/slip-fill'
import type { FillSection } from '~/features/slip-fill'
import SlipFieldEditor from './SlipFieldEditor.vue'

const props = defineProps<{
  design: SlipDesign
  /** Problems to show (empty until the owner tries to save). */
  problems: FillProblems
  serverErrors: Record<string, string>
  /**
   * The shop's prices by item key, in `priceCurrency` (D56). Without them, Total is typed only and
   * the slip stays in `currency`.
   */
  prices?: ReadonlyMap<string, number>
  priceCurrency?: SlipShop['currency']
  /** Whole riel per dollar: a slip in the other currency is calculated at it. */
  rate?: number | null
}>()
const fill = defineModel<SlipFill>({ required: true })
/** The slip's currency: the owner can switch it on Total when there are prices (D56). */
const currency = defineModel<SlipShop['currency']>('currency', { required: true })
/** `calculated` while Total follows the prices; `manual` once the owner types over it. */
const totalSource = defineModel<TotalSource>('totalSource', { default: 'manual' })
const { t } = useI18n()
const sections = computed(() => fillSections(props.design))

const total = computed(() => props.prices
  ? slipTotal({ fields: svgTemplateFields(props.design), prices: props.prices, values: fill.value.values, currency: currency.value, priceCurrency: props.priceCurrency, rate: props.rate })
  : null)
/** Each entered item without a price is marked "No price" (D56); never without prices (Try it). */
const unpriced = computed(() => props.prices
  ? unpricedFieldKeys({ fields: svgTemplateFields(props.design), prices: props.prices, values: fill.value.values })
  : new Set<string>())
// A calculated Total follows every change to the counts, the prices and the currency.
watch([() => total.value?.amount, totalSource], ([amount, source]) => {
  if (source === 'calculated' && amount !== undefined && fill.value.amount !== amount) fill.value = { ...fill.value, amount }
}, { immediate: true })
function useCalculated() {
  totalSource.value = 'calculated'
}
/** A typed amount means nothing in the other currency: Total is calculated again (blank without a rate). */
function switchCurrency(code: SlipShop['currency']) {
  currency.value = code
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
  return section.steps.every(isCountStep) ? 'tiles' : 'rows'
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
      class="space-y-2.5"
      :data-section="section.id"
    >
      <header class="flex items-baseline justify-between gap-3 border-b border-default pb-1.5">
        <h3
          :id="'fill-section-' + section.id"
          class="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase"
          :class="hasProblem(section) ? 'text-error' : 'text-muted'"
        >
          <UIcon
            v-if="hasProblem(section)"
            name="i-lucide-circle-alert"
            class="size-3.5"
          />
          {{ t(`slipFill.sections.${section.id}`) }}
        </h3>
        <span
          v-if="totalOf(section)"
          class="text-xs font-medium text-highlighted tabular-nums"
          :data-testid="'section-total-' + section.id"
        >{{ totalOf(section) }}</span>
      </header>

      <div
        v-if="layoutOf(section) === 'tiles'"
        class="grid grid-cols-2 gap-2"
      >
        <SlipFieldEditor
          v-for="step in section.steps"
          :key="step.key"
          v-model="fill"
          :selected-key="step.key"
          :design="design"
          :currency="currency"
          :problems="problems"
          :server-errors="serverErrors"
          :total="total"
          :total-source="totalSource"
          :currency-switch="Boolean(prices)"
          :no-price="unpriced.has(step.key)"
          layout="tile"
          plain
          @typed-amount="totalSource = 'manual'"
          @use-calculated="useCalculated"
          @switch-currency="switchCurrency"
        />
      </div>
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
          :problems="problems"
          :server-errors="serverErrors"
          :total="total"
          :total-source="totalSource"
          :currency-switch="Boolean(prices)"
          :no-price="unpriced.has(step.key)"
          :layout="step.kind === 'checkbox' ? 'chip' : 'row'"
          plain
          @typed-amount="totalSource = 'manual'"
          @use-calculated="useCalculated"
          @switch-currency="switchCurrency"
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
          :problems="problems"
          :server-errors="serverErrors"
          :total="total"
          :total-source="totalSource"
          :currency-switch="Boolean(prices)"
          :no-price="unpriced.has(step.key)"
          layout="row"
          plain
          @typed-amount="totalSource = 'manual'"
          @use-calculated="useCalculated"
          @switch-currency="switchCurrency"
        />
      </div>
    </section>
  </div>
</template>
