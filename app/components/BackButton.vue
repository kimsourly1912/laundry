<script setup lang="ts">
/**
 * Back in a level-2 page's app bar (docs/standards/responsive-layout.md → Page levels): the page it
 * came from in history, so filters in the URL survive, otherwise `fallback`, the parent route.
 * With `to` it always goes to that route. `title` is the page's title: the arrow and the title are
 * one button, so the whole of it goes back, and it stays the page's `h1` (headings in order,
 * docs/standards/ui.md). Put it in `UDashboardNavbar`'s `#leading` slot and leave the navbar's own
 * `title` out.
 */
const props = defineProps<{ fallback?: string, to?: string, title?: string }>()

const { t } = useI18n()
const router = useRouter()

function goBack() {
  if (router.options.history.state.back) router.back()
  else void router.push(props.fallback ?? '/')
}
</script>

<template>
  <component
    :is="title ? 'h1' : 'div'"
    class="min-w-0"
  >
    <UButton
      :to="to"
      :label="title"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="ghost"
      :aria-label="title ? `${t('common.actions.back')}: ${title}` : t('common.actions.back')"
      class="min-w-0 max-w-full text-base font-semibold text-highlighted"
      @click="to ? undefined : goBack()"
    />
  </component>
</template>
