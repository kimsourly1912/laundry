<script setup lang="ts">
/**
 * The Try it tab (D51, D53): the owner's own form (`SlipFillForm`) for this draft, with the paper
 * it fills pinned above it.
 * A value out of range says so as it's typed, as on the owner's phone; Check like Save also asks for
 * the required fields. Nothing here is saved.
 */
import type { SlipDesign } from '#shared/contracts/slip-design'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { checkFill } from '#shared/slip/values'
import type { FillProblems, SlipFill } from '#shared/slip/values'
import { emptyFill, fillSteps, fillTotals } from '~/features/slip-fill'
import { SlipFillForm } from '~/features/orders'
import { sampleFill } from '../template-fields'

const props = defineProps<{
  design: SlipDesign
  fields: SvgSlipField[]
  /** False until the fields and the SVG are valid. */
  ready: boolean
  picture?: string
  previewFailed: boolean
}>()
const emit = defineEmits<{ reloadPreview: [], openDesign: [] }>()
const sample = defineModel<SlipFill>('sample', { required: true })
const currency = defineModel<'KHR' | 'USD'>('currency', { required: true })
const { t } = useI18n()
const steps = computed(() => props.ready ? fillSteps(props.design) : [])
const hasTotal = computed(() => props.fields.some(field => field.type === 'money'))
/** Required fields are asked for only after Check like Save, as the owner's Save does. */
const checked = ref(false)
const problems = computed((): FillProblems => {
  if (!props.ready) return {}
  const all = checkFill(props.design, sample.value)
  if (checked.value) return all
  return Object.fromEntries(Object.entries(all).filter(([, problem]) => problem.code !== 'required'))
})
/**
 * The panel body is the scroller. Nuxt UI's `useScrollShadow` masks the scroller's own edges, which
 * would fade the pinned paper too, so this reads the same scroll state (`useScroll`) and shades only
 * the paper's lower edge once the form has scrolled beneath it.
 */
const paper = useTemplateRef<HTMLElement>('paper')
const scroller = ref<HTMLElement | null>(null)
const { arrivedState } = useScroll(scroller)
onMounted(() => {
  scroller.value = paper.value?.closest<HTMLElement>('.overflow-y-auto') ?? null
})
/** The paper can fold away to give the form the whole screen. */
const paperShown = ref(true)
const problemCount = computed(() => Object.keys(problems.value).length)
const summary = computed(() => {
  const { pieces, kg } = fillTotals(steps.value, sample.value)
  return [pieces ? t('slipFill.pieces', { count: pieces }, pieces) : '', kg ? t('slipFill.kilograms', { count: kg }) : ''].filter(Boolean).join(' · ')
})

watch(currency, () => {
  sample.value = { ...sample.value, amount: null }
})

function useSample() {
  sample.value = sampleFill(props.fields, t('svgTemplates.sampleText'))
  checked.value = false
}

function clear() {
  sample.value = emptyFill()
  checked.value = false
}
</script>

<template>
  <UEmpty
    v-if="!ready"
    icon="i-lucide-receipt-text"
    :title="t('svgTemplates.tryNeedsDesign')"
    :actions="[{ label: t('svgTemplates.goDesign'), color: 'neutral', variant: 'outline', onClick: () => emit('openDesign') }]"
  />
  <div
    v-else
    class="min-w-0 space-y-4"
  >
    <!-- Pinned over the body's own padding (-top-4/-6): nothing scrolls into view above the paper. -->
    <div
      ref="paper"
      class="sticky -top-4 z-10 -mx-4 -mt-4 space-y-2 border-b bg-default px-4 pt-4 pb-2 transition-[box-shadow,border-radius] duration-200 sm:-top-6 sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-6"
      :class="arrivedState.top ? 'border-default' : 'rounded-b-xl border-transparent shadow-[0_14px_20px_-6px_rgb(0_0_0/0.28)] dark:shadow-[0_12px_24px_-8px_rgb(255_255_255/0.07)]'"
      data-testid="try-paper"
    >
      <template v-if="paperShown">
        <img
          v-if="picture"
          :src="picture"
          :alt="t('svgTemplates.paperPreview')"
          class="max-h-[38vh] w-full rounded-md bg-white object-contain ring-1 ring-default"
          data-testid="svg-paper-preview"
        >
        <UAlert
          v-else-if="previewFailed"
          color="error"
          :title="t('orders.preview.failed')"
          :actions="[{ label: t('common.actions.retry'), onClick: () => emit('reloadPreview') }]"
        />
        <USkeleton
          v-else
          class="h-40 w-full"
        />
      </template>
      <div class="flex flex-wrap items-center gap-1">
        <UButton
          :label="t(paperShown ? 'svgTemplates.hidePaper' : 'svgTemplates.showPaper')"
          :icon="paperShown ? 'i-lucide-chevron-up' : 'i-lucide-receipt-text'"
          color="neutral"
          variant="ghost"
          size="sm"
          class="mr-auto"
          :aria-expanded="paperShown"
          @click="paperShown = !paperShown"
        />
        <UButton
          :label="t('svgTemplates.useSample')"
          icon="i-lucide-sparkles"
          color="neutral"
          variant="ghost"
          size="sm"
          @click="useSample"
        />
        <UButton
          :label="t('svgTemplates.clearSample')"
          icon="i-lucide-eraser"
          color="neutral"
          variant="ghost"
          size="sm"
          @click="clear"
        />
      </div>
    </div>

    <p class="text-sm text-muted">
      {{ t('svgTemplates.tryHint') }}
    </p>

    <UFormField
      v-if="hasTotal"
      :label="t('svgTemplates.sampleCurrency')"
      orientation="horizontal"
    >
      <USelect
        v-model="currency"
        :items="['KHR', 'USD']"
      />
    </UFormField>

    <SlipFillForm
      v-model="sample"
      :design="design"
      :currency="currency"
      :problems="problems"
      :server-errors="{}"
    />

    <div class="flex flex-wrap items-center gap-3 border-t border-default pt-4">
      <span
        v-if="summary"
        class="text-sm font-medium text-highlighted tabular-nums"
      >{{ summary }}</span>
      <UButton
        :label="t('svgTemplates.checkLikeSave')"
        icon="i-lucide-list-checks"
        color="neutral"
        variant="outline"
        data-testid="try-check"
        @click="checked = true"
      />
      <p
        v-if="checked"
        class="flex items-center gap-1.5 text-sm"
        :class="problemCount ? 'text-error' : 'text-success'"
        role="status"
      >
        <UIcon
          :name="problemCount ? 'i-lucide-circle-alert' : 'i-lucide-circle-check'"
          class="size-4 shrink-0"
        />
        {{ problemCount ? t('svgTemplates.checkProblems', { count: problemCount }) : t('svgTemplates.checkPassed') }}
      </p>
    </div>
  </div>
</template>
