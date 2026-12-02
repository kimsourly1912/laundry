<script setup lang="ts">
/**
 * Back in a level-2 page's app bar (docs/standards/responsive-layout.md → Page levels): the page it
 * came from in history, so filters in the URL survive, otherwise `fallback`, the parent route.
 * Put it in `UDashboardNavbar`'s `#leading` slot.
 */
const props = defineProps<{ fallback: string }>()

const { t } = useI18n()
const router = useRouter()

function goBack() {
  if (router.options.history.state.back) router.back()
  else void router.push(props.fallback)
}
</script>

<template>
  <UButton
    icon="i-lucide-arrow-left"
    color="neutral"
    variant="ghost"
    :aria-label="t('common.actions.back')"
    @click="goBack"
  />
</template>
