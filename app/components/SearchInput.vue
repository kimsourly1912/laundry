<script setup lang="ts">
/**
 * The one search box (reference: docs/reference/search-input.md). The box shows every keystroke;
 * the model is the trimmed text, published 300 ms after typing stops, at once on Enter, Escape or
 * Clear. Bind it straight to the filter it drives: callers don't debounce or trim again.
 * Other attributes (class, inputmode, data-testid) go to the underlying UInput.
 */
defineProps<{ placeholder: string }>()

const search = defineModel<string>({ default: '' })
const { t } = useI18n()
const input = useTemplateRef('input')

const text = ref(search.value)

function publish() {
  const value = text.value.trim()
  if (value !== search.value) search.value = value
}
const publishSoon = useDebounceFn(publish, 300)
watch(text, publishSoon)

// A change from outside (a "Clear filters" button, Back) shows in the box, unless it only differs
// by the spaces we trimmed.
watch(search, (value) => {
  if (value !== text.value.trim()) text.value = value
})

function clear() {
  text.value = ''
  publish()
  input.value?.inputRef?.focus()
}

// Enter is the phone keyboard's "Search" key: search now and close the keyboard so the results show.
function submit(event: KeyboardEvent) {
  publish()
  ;(event.target as HTMLInputElement).blur()
}

// Escape empties a filled box; an empty one lets Escape through (to close a modal around it).
function escape(event: KeyboardEvent) {
  if (!text.value) return
  event.stopPropagation()
  clear()
}
</script>

<template>
  <!-- The trailing slot is always declared: UInput reads it once to reserve the right padding,
       so a slot that appeared only with text would overlap it. The button is hidden with v-show,
       not v-if: an empty slot falls back to UInput's own trailing icon, a second search icon. -->
  <UInput
    ref="input"
    v-model="text"
    type="search"
    icon="i-lucide-search"
    enterkeyhint="search"
    :placeholder="placeholder"
    :aria-label="placeholder"
    :ui="{ base: '[&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden' }"
    @keydown.enter.prevent="submit"
    @keydown.esc="escape"
  >
    <template #trailing>
      <UButton
        v-show="text"
        icon="i-lucide-x"
        color="neutral"
        variant="link"
        size="sm"
        :aria-label="t('common.actions.clearSearch')"
        @click="clear"
      />
    </template>
  </UInput>
</template>
