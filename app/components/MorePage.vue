<script setup lang="ts">
/**
 * More, the last tab in both areas (docs/standards/page-patterns.md → More, D50): the area's other
 * pages and Account as one list, then Appearance, the area's own sections (the shop's support), and
 * Sign out last.
 */
import type { ShellLink } from './AppShell.vue'

const props = defineProps<{
  /** The area's other pages, before Account. */
  links?: ShellLink[]
}>()

const { t } = useI18n()
const items = computed(() => [
  ...(props.links ?? []).map(link => ({ ...link, label: t(link.label) })),
  { label: t('account.page.title'), icon: 'i-lucide-circle-user', to: '/account' },
])
</script>

<template>
  <UDashboardPanel id="more">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t('more.title')"
      />
    </template>

    <template #body>
      <div class="space-y-6">
        <ul class="divide-y divide-default rounded-md border border-default">
          <li
            v-for="item in items"
            :key="item.to"
          >
            <NuxtLink
              :to="item.to"
              class="flex items-center gap-3 px-4 py-4 hover:bg-elevated/50 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <UIcon
                :name="item.icon"
                class="size-5 shrink-0 text-muted"
              />
              <span class="flex-1">{{ item.label }}</span>
              <UIcon
                name="i-lucide-chevron-right"
                class="size-4 text-muted rtl:rotate-180"
              />
            </NuxtLink>
          </li>
        </ul>

        <div class="flex items-center justify-between gap-3">
          <span
            id="more-appearance"
            class="flex items-center gap-3"
          >
            <UIcon
              name="i-lucide-sun-moon"
              class="size-5 shrink-0 text-muted"
            />
            {{ t('more.appearance') }}
          </span>
          <UColorModeSelect aria-labelledby="more-appearance" />
        </div>

        <slot />

        <SignOutButton
          variant="outline"
          data-testid="sign-out"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
