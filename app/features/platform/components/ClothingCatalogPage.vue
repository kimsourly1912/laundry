<script setup lang="ts">
import { intakeFieldId, INTAKE_GROUPS, INTAKE_ITEMS } from '#shared/html-slip/items'

const { t } = useI18n()
const search = ref('')
const group = ref('all')
const copiedId = ref('')
async function copy(id: string) {
  await navigator.clipboard.writeText('data-field="' + id + '"')
  copiedId.value = id
  setTimeout(() => {
    if (copiedId.value === id) copiedId.value = ''
  }, 1500)
}
const groups = computed(() => [
  { value: 'all', label: t('platform.clothingCatalog.allGroups') },
  ...INTAKE_GROUPS.map(value => ({ value, label: t(`platform.clothingCatalog.groups.${value}`) })),
])
const sections = computed(() => {
  const needle = search.value.toLowerCase()
  const matches = INTAKE_ITEMS.filter(item => (group.value === 'all' || item.group === group.value)
    && [item.label, item.key, intakeFieldId(item)].some(text => text.toLowerCase().includes(needle)))
  return INTAKE_GROUPS
    .map(value => ({ value, label: t(`platform.clothingCatalog.groups.${value}`), items: matches.filter(item => item.group === value) }))
    .filter(section => section.items.length)
})
</script>

<template>
  <UDashboardPanel id="platform-clothing-catalog">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t('platform.nav.catalog')"
      />
    </template>
    <template #body>
      <div class="space-y-4">
        <div class="flex flex-wrap gap-3">
          <SearchInput
            v-model="search"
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
          v-if="!sections.length"
          icon="i-lucide-search-x"
          :title="t('platform.clothingCatalog.noMatch')"
        />
        <section
          v-for="section in sections"
          :key="section.value"
          class="space-y-2 not-first:mt-8"
          :aria-labelledby="'catalog-group-' + section.value"
        >
          <h2
            :id="'catalog-group-' + section.value"
            class="flex items-center gap-2 text-sm font-medium text-highlighted"
          >
            {{ section.label }}
            <UBadge
              :label="String(section.items.length)"
              color="neutral"
              variant="subtle"
              size="sm"
            />
          </h2>
          <ul class="grid grid-cols-2 gap-3">
            <li
              v-for="item in section.items"
              :key="item.key"
              class="flex min-w-0 flex-col gap-3 rounded-lg border border-default p-3"
            >
              <div class="flex items-start justify-between gap-2">
                <h3 class="min-w-0 truncate font-medium text-highlighted">
                  {{ item.label }}
                </h3>
                <UBadge
                  :label="t(`platform.clothingCatalog.kinds.${item.kind}`)"
                  color="neutral"
                  variant="subtle"
                  class="shrink-0"
                />
              </div>
              <div class="mt-auto flex items-center justify-between gap-2 rounded-md bg-elevated/50 py-1 pr-1 pl-2">
                <code class="min-w-0 truncate text-xs text-muted">{{ intakeFieldId(item) }}</code>
                <UButton
                  :icon="copiedId === intakeFieldId(item) ? 'i-lucide-check' : 'i-lucide-copy'"
                  :aria-label="t('platform.clothingCatalog.copy', { id: intakeFieldId(item) })"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  @click="copy(intakeFieldId(item))"
                />
              </div>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </UDashboardPanel>
</template>
