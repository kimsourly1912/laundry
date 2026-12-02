<script setup lang="ts">
import { digitsOnly } from '#shared/contracts/phone'
import type { TotalSource } from '#shared/contracts/orders'
import type { SlipDesign, SlipElement, SlipShop } from '#shared/contracts/slip-design'
import type { SlipTotal } from '#shared/slip/total'
import type { FillProblems, SlipFill } from '#shared/slip/values'
import { fillSteps, problemKey, problemMessage, SlipCountInput } from '~/features/slip-fill'
import type { FillStep } from '~/features/slip-fill'

const props = defineProps<{
  /** The total the shop's prices make (D56); none where there are no prices (Try it). */
  total?: SlipTotal | null
  totalSource?: TotalSource
  design: SlipDesign
  selectedKey: string
  plain?: boolean
  /**
   * How the form shows this field (D53): a row (label and control), a tile in a count grid, or a
   * chip among the services. Rows are the default.
   */
  layout?: 'row' | 'tile' | 'chip'
  currency: SlipShop['currency']
  /** Total offers ៛ / $ (D56): the slip's own currency, the shop's main one to start with. */
  currencySwitch?: boolean
  /** The field has a value but its item has no price (D56): left out of the total, marked "No price". */
  noPrice?: boolean
  /** Problems to show (empty until the owner tries to save). */
  problems: FillProblems
  /** The server's own words for a field it refused, by the same keys. */
  serverErrors: Record<string, string>
}>()
const fill = defineModel<SlipFill>({ required: true })
const emit = defineEmits<{
  /** The owner typed in Total: it is theirs now ("Manual"). */
  typedAmount: []
  /** Use calculated: back to the total the prices make. */
  useCalculated: []
  /** ៛ or $ for this slip. */
  switchCurrency: [currency: SlipShop['currency']]
}>()

const { t } = useI18n()
const steps = computed(() => fillSteps(props.design))
const fields = useTemplateRef('fields')

function labelOf(step: FillStep): string {
  const label = step.kind === 'choice'
    ? props.design.groups.find(group => group.id === step.key)?.label
    : 'element' in step && 'label' in step.element ? step.element.label : undefined
  const name = label?.trim() || t('slipFill.untitled')
  if (step.kind === 'number' && step.element.type === 'number' && step.element.unit) {
    return t('orders.new.quantityWithUnit', { label: name, unit: step.element.unit })
  }
  return name
}

function isRequired(step: FillStep): boolean {
  if (step.kind === 'paid') return false
  if (step.kind === 'choice') return props.design.groups.find(group => group.id === step.key)?.required ?? false
  return 'required' in step.element && step.element.required
}

function errorOf(step: FillStep): string | undefined {
  const key = problemKey(step)
  const problem = props.problems[key]
  if (problem) {
    const { key: message, params } = problemMessage(problem)
    return t(`slipFill.problems.${message}`, params ?? {})
  }
  return props.serverErrors[key]
}

function setValue(key: string, value: number | string | boolean | undefined) {
  const rest = Object.fromEntries(Object.entries(fill.value.values).filter(([item]) => item !== key))
  const empty = value === undefined || value === '' || value === false
  fill.value = { ...fill.value, values: empty ? rest : { ...rest, [key]: value } }
}

function countOf(key: string): number | undefined {
  const value = fill.value.values[key]
  return typeof value === 'number' ? value : undefined
}

const textOf = (key: string) => {
  const value = fill.value.values[key]
  return typeof value === 'string' ? value : ''
}
const optionLabel = (option: SlipElement) => ('label' in option && option.label.trim()) || t('slipFill.untitled')

// The amount as typed, so `12.` or `13,500` stay as the owner types them; the fill holds minor units (-1: not an amount).
const amountText = ref('')
watch(() => fill.value.amount, (amount) => {
  if (parseMoney(amountText.value, props.currency) !== amount) amountText.value = amount === null ? '' : moneyInput(amount, props.currency)
}, { immediate: true })
// Another currency writes the same amount its own way (`12.50` → `1250`).
watch(() => props.currency, (currency) => {
  const amount = fill.value.amount
  amountText.value = amount === null || amount < 0 ? '' : moneyInput(amount, currency)
})
const SYMBOLS = { KHR: '៛', USD: '$' } as const
function setAmount(text: string) {
  amountText.value = text
  fill.value = { ...fill.value, amount: text.trim() ? parseMoney(text, props.currency) ?? -1 : null }
  emit('typedAmount')
}

/** Total's state beside its label (D56): calculated from the prices, or typed by the owner. */
const totalHint = computed(() => {
  if (!props.total || props.total.amount === null) return undefined
  return t(props.totalSource === 'calculated' ? 'orders.total.calculated' : 'orders.total.manual')
})
/** Typed over: offer the calculated total back, when it's a different amount. */
const calculatedOffer = computed(() => {
  const amount = props.total?.amount
  return props.totalSource === 'manual' && amount != null && amount !== fill.value.amount ? formatMoney(amount, props.currency) : undefined
})
const noPriceText = computed(() => (props.noPrice ? t('orders.total.noPrice') : undefined))
const unpricedText = computed(() => props.total?.unpriced.length ? t('orders.total.unpriced', { items: props.total.unpriced.map(item => item.label).join(', ') }) : undefined)

async function focusField() {
  await nextTick()
  const field = fields.value?.querySelector<HTMLElement>('input:not([type="hidden"]), [role="checkbox"], [role="radio"]')
  field?.focus({ preventScroll: true })
  // The whole card, clear of the page's Save bar (its scroll margin).
  fields.value?.scrollIntoView({ block: 'nearest' })
}

defineExpose({ focusField })
</script>

<template>
  <div
    ref="fields"
    :class="plain ? undefined : 'scroll-mb-20 px-4 py-3'"
  >
    <div
      v-for="step in steps.filter(item => item.key === selectedKey)"
      :key="step.key"
      :data-field="step.key"
    >
      <div
        v-if="layout === 'tile' && step.kind === 'number' && step.element.type === 'number'"
        class="rounded-xl border p-3 transition-colors"
        :class="errorOf(step) ? 'border-error bg-error/5' : countOf(step.key) !== undefined ? 'border-primary bg-primary/5' : 'border-default bg-elevated/30'"
      >
        <UFormField
          :label="labelOf(step)"
          :hint="noPriceText"
          :required="isRequired(step)"
          :error="errorOf(step)"
          :ui="{ label: 'font-medium wrap-anywhere', container: 'mt-1.5', error: 'text-xs' }"
        >
          <SlipCountInput
            :model-value="countOf(step.key)"
            :range="step.element"
            :label="labelOf(step)"
            :required="isRequired(step)"
            :test-id="`field-${step.key}`"
            block
            :ui="{ base: 'text-sm font-medium tabular-nums' }"
            @update:model-value="setValue(step.key, $event)"
          />
        </UFormField>
      </div>

      <UFormField
        v-else-if="step.kind === 'number' && step.element.type === 'number'"
        :label="labelOf(step)"
        :hint="noPriceText"
        :required="isRequired(step)"
        :error="errorOf(step)"
        orientation="horizontal"
        class="flex-wrap items-center justify-between gap-3 wrap-anywhere"
      >
        <SlipCountInput
          :model-value="countOf(step.key)"
          :range="step.element"
          :label="labelOf(step)"
          :required="isRequired(step)"
          :test-id="`field-${step.key}`"
          :step="step.element.unit === 'kg' ? 0.5 : 1"
          @update:model-value="setValue(step.key, $event)"
        />
      </UFormField>

      <template v-else-if="layout === 'chip' && step.kind === 'checkbox'">
        <UButton
          :label="labelOf(step)"
          :icon="fill.values[step.key] === true ? 'i-lucide-check' : 'i-lucide-plus'"
          :color="errorOf(step) ? 'error' : fill.values[step.key] === true ? 'primary' : 'neutral'"
          :variant="fill.values[step.key] === true ? 'solid' : 'outline'"
          :aria-pressed="fill.values[step.key] === true"
          class="rounded-full"
          :data-testid="`field-${step.key}`"
          @click="setValue(step.key, fill.values[step.key] !== true)"
        />
        <p
          v-if="noPriceText"
          class="mt-1 text-xs text-muted"
        >
          {{ noPriceText }}
        </p>
        <p
          v-if="errorOf(step)"
          class="mt-1 text-xs text-error"
        >
          {{ errorOf(step) }}
        </p>
      </template>

      <UFormField
        v-else-if="step.kind === 'textField'"
        :label="labelOf(step)"
        :required="isRequired(step)"
        :error="errorOf(step)"
      >
        <UInput
          :model-value="textOf(step.key)"
          :maxlength="'maxLength' in step.element ? step.element.maxLength : 200"
          class="w-full"
          autocomplete="off"
          :data-testid="`field-${step.key}`"
          @update:model-value="setValue(step.key, String($event))"
        />
      </UFormField>

      <UFormField
        v-else-if="step.kind === 'checkbox'"
        :error="errorOf(step)"
      >
        <UCheckbox
          :model-value="fill.values[step.key] === true"
          :label="labelOf(step)"
          :description="noPriceText"
          :required="isRequired(step)"
          variant="card"
          :data-testid="`field-${step.key}`"
          @update:model-value="setValue(step.key, $event === true)"
        />
      </UFormField>

      <UFormField
        v-else-if="step.kind === 'choice'"
        :error="errorOf(step)"
      >
        <URadioGroup
          :required="isRequired(step)"
          :model-value="typeof fill.values[step.key] === 'string' ? String(fill.values[step.key]) : undefined"
          :items="step.options.map(option => ({ label: optionLabel(option), value: option.id }))"
          variant="card"
          :data-testid="`field-${step.key}`"
          @update:model-value="setValue(step.key, String($event))"
        >
          <template #legend>
            {{ labelOf(step) }}
            <span
              v-if="isRequired(step)"
              class="text-error"
              aria-hidden="true"
            >*</span>
          </template>
        </URadioGroup>
      </UFormField>

      <UFormField
        v-else-if="step.kind === 'phone'"
        :label="labelOf(step)"
        :required="isRequired(step)"
        :error="errorOf(step)"
        :hint="isRequired(step) ? undefined : t('common.optional')"
      >
        <UInput
          :model-value="fill.phone"
          type="tel"
          inputmode="numeric"
          maxlength="30"
          autocomplete="off"
          class="w-full"
          :placeholder="t('orders.new.phoneExample')"
          data-testid="field-phone"
          @update:model-value="fill = { ...fill, phone: digitsOnly(String($event)) }"
        />
      </UFormField>

      <UFormField
        v-else-if="step.kind === 'amount'"
        :label="labelOf(step)"
        :hint="totalHint"
        :required="isRequired(step)"
        :error="errorOf(step)"
        :help="unpricedText"
        data-testid="total-field"
      >
        <div class="flex gap-2">
          <UInput
            :model-value="amountText"
            :inputmode="currency === 'KHR' ? 'numeric' : 'decimal'"
            :placeholder="t(currency === 'KHR' ? 'orders.new.amountExampleKhr' : 'orders.new.amountExampleUsd')"
            autocomplete="off"
            class="min-w-0 flex-1 tabular-nums"
            data-testid="field-amount"
            @update:model-value="setAmount(String($event))"
          >
            <template
              v-if="!currencySwitch"
              #trailing
            >
              <span class="text-muted">{{ SYMBOLS[currency] }}</span>
            </template>
          </UInput>
          <UFieldGroup
            v-if="currencySwitch"
            role="group"
            :aria-label="t('orders.total.currency')"
          >
            <UButton
              v-for="(symbol, code) in SYMBOLS"
              :key="code"
              :label="symbol"
              :aria-label="t(`shopProfile.currencies.${code}`)"
              :aria-pressed="currency === code"
              :color="currency === code ? 'primary' : 'neutral'"
              :variant="currency === code ? 'solid' : 'outline'"
              class="w-10 justify-center"
              :data-testid="'currency-' + code"
              @click="currency !== code && emit('switchCurrency', code)"
            />
          </UFieldGroup>
        </div>
        <UButton
          v-if="calculatedOffer"
          :label="t('orders.total.useCalculated', { amount: calculatedOffer })"
          icon="i-lucide-calculator"
          color="neutral"
          variant="link"
          size="sm"
          class="mt-1 px-0"
          data-testid="use-calculated"
          @click="emit('useCalculated')"
        />
      </UFormField>

      <URadioGroup
        v-else-if="step.kind === 'paid'"
        :legend="t('orders.new.paymentStatus')"
        :model-value="fill.paid ? 'paid' : 'unpaid'"
        :items="[{ label: t('slipFill.notPaid'), value: 'unpaid' }, { label: t('slipFill.paid'), value: 'paid' }]"
        variant="card"
        orientation="horizontal"
        class="[&_[data-slot=item]]:flex-1"
        data-testid="field-paid"
        @update:model-value="fill = { ...fill, paid: $event === 'paid' }"
      />
    </div>
  </div>
</template>
