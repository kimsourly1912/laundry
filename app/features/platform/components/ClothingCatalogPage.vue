<script setup lang="ts">
import { intakeFieldId, INTAKE_GROUPS, INTAKE_ITEMS } from '#shared/html-slip/items'

const { t } = useI18n()
const search = ref('')
const group = ref('all')
const binding = (id: string) => 'data-field="' + id + '"'
const groups = computed(() => [
  { value: 'all', label: t('platform.clothingCatalog.allGroups') },
  ...INTAKE_GROUPS.map(value => ({ value, label: t(`platform.clothingCatalog.groups.${value}`) })),
])
const entries = computed(() => {
  const needle = search.value.trim().toLowerCase()
  return INTAKE_ITEMS.filter(item => (group.value === 'all' || item.group === group.value)
    && [item.label, item.key, intakeFieldId(item)].some(text => text.toLowerCase().includes(needle)))
})
</script>

<template>
  <UDashboardPanel id="platform-clothing-catalog">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t('platform.nav.clothingCatalog')"
      />
    </template>
    <template #body>
      <div class="space-y-4">
        <div class="flex flex-wrap gap-3">
          <UInput
            v-model="search"
            type="search"
            icon="i-lucide-search"
            :aria-label="t('platform.clothingCatalog.search')"
            :placeholder="t('platform.clothingCatalog.search')"
            class="min-w-48 flex-1 sm:flex-none"
          />
          <USelect
            v-model="group"
            :items="groups"
            :aria-label="t('platform.clothingCatalog.category')"
            class="min-w-42"
          />
        </div>
        <UEmpty
          v-if="!entries.length"
          icon="i-lucide-search-x"
          :title="t('platform.clothingCatalog.noMatch')"
        />
        <ul
          v-else
          class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          <li
            v-for="item in entries"
            :key="item.key"
            class="min-w-0 space-y-2 rounded-lg border border-default p-4"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-medium text-highlighted">
                {{ item.label }}
              </h2>
              <UBadge
                :label="t(`platform.clothingCatalog.kinds.${item.kind}`)"
                color="neutral"
                variant="subtle"
              />
            </div>
            <p class="text-sm text-muted">
              {{ t(`platform.clothingCatalog.groups.${item.group}`) }}
            </p>
            <code class="block text-sm wrap-anywhere text-muted">{{ binding(intakeFieldId(item)) }}</code>
          </li>
        </ul>
      </div>
    </template>
  </UDashboardPanel>
</template>
