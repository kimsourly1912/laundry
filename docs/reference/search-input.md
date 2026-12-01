# SearchInput

← [Reference](./README.md)

The one search box for every list. Source: `app/components/SearchInput.vue` (auto-imported).

The model is the **trimmed** text. It updates 300 ms after typing stops (VueUse `useDebounceFn`, auto-imported by `@vueuse/nuxt`), and at once on Enter, Escape or the clear button. The box itself shows every keystroke. Bind the model straight to the filter or the list query it drives: callers don't debounce or trim again. A change made outside (a "Clear filters" button, Back to an earlier URL) shows in the box.

| Key | Does |
|---|---|
| Enter (the phone keyboard's "Search", from `enterkeyhint="search"`) | Searches now and closes the keyboard so the results show |
| Escape | Clears a filled box. In an empty box it passes through, so it can still close a modal around the box |

It wraps `UInput` with a search icon and a clear button drawn from the icon set (`i-lucide-x`, labelled `common.actions.clearSearch`), which puts focus back in the box. The browser's native cross is hidden, so it looks the same everywhere. The `placeholder` is also the accessible name. Other attributes (`class`, `inputmode`, `data-testid`) go to the `<input>`.

| Prop | Type | Notes |
|---|---|---|
| `v-model` | `string` | The trimmed search text |
| `placeholder` | `string` | Required; an `en.json` string |

```vue
<script setup lang="ts">
const { t } = useI18n()
const { filters } = usePaginatedQuery({ search: '' })
</script>

<template>
  <SearchInput
    v-model="filters.search"
    :placeholder="t('platform.shops.search')"
    class="w-full"
  />
</template>
```
