<script setup lang="ts">
/**
 * The one signed-in shell for the shop and the platform (docs/standards/responsive-layout.md →
 * Application shell, D50): a phone-sized app at every width. The app bar, toolbar and body are
 * centred in the `max-w-page` column; the area's destinations are a bottom tab bar, shown only on
 * the destinations themselves (level-1 pages). A level-2 page has Back and may bring its own
 * `<BottomBar>`.
 *
 * Nothing is fixed over the page: the shell is one screen-high column of the page (whose body
 * scrolls), then the tab bar, then the safe-area inset. A page's `<BottomBar>` is its panel's
 * `#footer`, so the body always ends above the bars, whatever their height.
 */
export interface ShellLink {
  /** i18n key. */
  label: string
  icon: string
  to: string
}

const props = defineProps<{ links: ShellLink[] }>()

const { t } = useI18n()
const route = useRoute()

const tabs = computed(() => props.links.map(link => ({
  ...link,
  label: t(link.label),
  active: link.to === '/' ? route.path === '/' : route.path === link.to || route.path.startsWith(`${link.to}/`),
  testId: `tab-${link.to === '/' ? 'fill-slip' : link.to.split('/').at(-1)}`,
})))
const showTabs = computed(() => route.meta.tabs !== false && props.links.some(link => link.to === route.path))
</script>

<template>
  <div
    data-shell
    :data-tabs="showTabs || undefined"
    class="fixed inset-0 flex flex-col bg-default pb-[env(safe-area-inset-bottom)]"
  >
    <UDashboardGroup
      unit="rem"
      class="relative inset-auto min-h-0 flex-1"
    >
      <slot />
    </UDashboardGroup>

    <nav
      v-if="showTabs"
      :aria-label="t('app.navigation')"
      class="shrink-0 border-t border-default bg-default"
    >
      <ul class="mx-auto flex w-full max-w-page">
        <li
          v-for="tab in tabs"
          :key="tab.to"
          class="flex-1"
        >
          <NuxtLink
            :to="tab.to"
            :aria-current="tab.active ? 'page' : undefined"
            class="flex min-h-15 flex-col items-center justify-center gap-1 px-1 text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            :class="tab.active ? 'text-primary' : 'text-muted hover:text-highlighted'"
            :data-testid="tab.testId"
          >
            <UIcon
              :name="tab.icon"
              class="size-6 shrink-0"
            />
            {{ tab.label }}
          </NuxtLink>
        </li>
      </ul>
    </nav>
  </div>
</template>
