<script setup lang="ts">
/**
 * The owner's slip form (D53), shared by New slip and the template editor's Try it: the fields in
 * counter order by section (customer, laundry by catalog group, services, notes, total), counts as
 * tiles with a running total per section, services as chips. Each field keeps \`data-field\` so a
 * page can find and focus the first problem in page order.
 */
import type { SlipDesign, SlipShop } from '#shared/contracts/slip-design'
import type { FillProblems, SlipFill } from '#shared/slip/values'
import { fillSections, fillTotals, isCountStep, problemKey } from '~/features/slip-fill'
import type { FillSection } from '~/features/slip-fill'
import SlipFieldEditor from './SlipFieldEditor.vue'

const props = defineProps<{
  design: SlipDesign
  currency: SlipShop['currency']
  /** Problems to show (empty until the owner tries to save). */
  problems: FillProblems
  serverErrors: Record<string, string>
}>()
const fill = defineModel<SlipFill>({ required: true })
const { t } = useI18n()
const sections = computed(() => fillSections(props.design))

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
          layout="tile"
          plain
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
          :layout="step.kind === 'checkbox' ? 'chip' : 'row'"
          plain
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
          layout="row"
          plain
        />
      </div>
    </section>
  </div>
</template>
