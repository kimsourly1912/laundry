<script setup lang="ts">
const props = defineProps<{
  label: string
  range: { min: number, max: number, decimals: number }
  testId?: string
  required?: boolean
  /** − and + move by this much (0.5 for kilograms); the first + gives it. */
  step?: number
}>()
/** An empty box is `undefined` and stays empty on the slip; it never shows a 0. */
const count = defineModel<number>()
const { t } = useI18n()
// Keep extra digits visible so the slip can report a precision error.
const formatOptions = { useGrouping: false, maximumFractionDigits: 20 }

function update(value: number | null | undefined) {
  count.value = typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/**
 * − down to 0, or a 0 left in the box, empties it (D61): the row looks empty again, with only +.
 * Not while typing (`onInput`), so `0.5` can be typed. A range that starts above 0 keeps its error.
 */
function commit(value: number | null | undefined) {
  update(value === 0 && props.range.min <= 0 ? undefined : value)
}

// The order form and live studio preview both validate as the owner types, before blur.
function onInput(event: Event) {
  const text = (event.target as HTMLInputElement).value.trim()
  const value = Number(text)
  if (!text) update(undefined)
  else if (Number.isFinite(value)) update(value)
}

// The box takes no more whole-number digits than the largest allowed value has (999 → 3).
const maxDigits = computed(() => String(Math.trunc(Math.abs(props.range.max))).length)

// Stop a typed or pasted digit that would pass that length; accept a decimal keypad that submits a
// comma before the English number parser checks it.
function onBeforeInput(event: InputEvent) {
  const text = event.data ?? event.dataTransfer?.getData('text/plain')
  if (event.isComposing || !text || !event.cancelable || !event.inputType.startsWith('insert')) return
  const input = event.target as HTMLInputElement
  const start = input.selectionStart ?? input.value.length
  const end = input.selectionEnd ?? start
  const wholePart = (input.value.slice(0, start) + text + input.value.slice(end)).split(/[.,]/)[0] ?? ''
  if (wholePart.replace(/\D/g, '').length > maxDigits.value) {
    event.preventDefault()
    return
  }
  if (!props.range.decimals || !/^-?\d*,\d*$/.test(text)) return
  if (input.value.slice(0, start).includes('.') || input.value.slice(end).includes('.')) return
  event.preventDefault()
  input.setRangeText(text.replace(',', '.'), start, end, 'end')
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
</script>

<template>
  <UInputNumber
    :model-value="count ?? null"
    :min="range.min"
    :max="range.max"
    :step="step ?? 1"
    :starting-value="step ?? 1"
    :step-snapping="false"
    :decrement-disabled="count === undefined"
    :format-options="formatOptions"
    inputmode="none"
    locale="en"
    :aria-label="label"
    :required="required"
    :data-testid="testId"
    disable-wheel-change
    allow-invalid
    class="w-32 max-w-full"
    :ui="{ base: 'pointer-coarse:pointer-events-none pointer-coarse:select-none pointer-coarse:caret-transparent' }"
    @beforeinput.capture="onBeforeInput"
    @input="onInput"
    @update:model-value="commit"
  >
    <template #decrement>
      <!-- Empty shows only +: − and the number appear once there's a count (D61). Invisible keeps + in place and leaves the tab order. -->
      <UButton
        icon="i-lucide-minus"
        color="neutral"
        variant="soft"
        size="sm"
        :class="count === undefined && 'invisible'"
        :aria-label="t('slipFill.removeOne', { field: label })"
      />
    </template>
    <template #increment>
      <UButton
        icon="i-lucide-plus"
        variant="soft"
        size="sm"
        :aria-label="t('slipFill.addOne', { field: label })"
      />
    </template>
  </UInputNumber>
</template>
