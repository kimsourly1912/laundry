<script setup lang="ts">
import type { Page } from '#shared/contracts/common'
import type { SvgTemplateListItem } from '#shared/contracts/svg-slip-template'

const { t } = useI18n()
const { can } = useSession()
const { page, pageSize, query } = usePaginatedQuery({})
const templates = useApiQuery('svg-templates:list', () => apiFetch<Page<SvgTemplateListItem>>('/platform/slip-templates', { query: query.value }), { watch: [query] })
</script>

<template>
  <UDashboardPanel id="svg-template-list">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t('platform.nav.templates')"
      >
        <template #right>
          <UButton
            v-if="can('template:write')"
            :label="t('common.actions.create')"
            icon="i-lucide-plus"
            to="/platform/slip-template/new"
          />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <div class="space-y-4">
        <PageLoadError
          v-if="templates.error.value"
          :error="templates.error.value"
          @retry="templates.refresh()"
        />
        <USkeleton
          v-else-if="templates.loading.value"
          class="h-24 w-full"
        />
        <UEmpty
          v-else-if="!templates.data.value?.items.length"
          icon="i-lucide-receipt-text"
          :title="t('svgTemplates.empty')"
          :description="t('svgTemplates.emptyHint')"
        />
        <template v-else>
          <ul class="divide-y divide-default overflow-hidden rounded-lg border border-default">
            <li
              v-for="item in templates.data.value.items"
              :key="item.id"
            >
              <NuxtLink
                :to="'/platform/slip-template/' + item.id"
                class="flex items-center justify-between gap-4 px-4 py-4 hover:bg-elevated"
              >
                <span class="break-words font-medium">{{ item.name }}</span>
                <UBadge
                  v-if="!item.published"
                  color="neutral"
                  variant="subtle"
                  icon="i-lucide-file-pen"
                  :label="t('svgTemplates.draft')"
                />
                <UBadge
                  v-else-if="item.unpublishedChanges"
                  color="warning"
                  variant="subtle"
                  icon="i-lucide-circle-dot"
                  :label="t('svgTemplates.unpublished', { version: item.published.number })"
                />
                <UBadge
                  v-else
                  color="success"
                  variant="subtle"
                  icon="i-lucide-circle-check"
                  :label="t('svgTemplates.publishedVersion', { version: item.published.number })"
                />
              </NuxtLink>
            </li>
          </ul>
          <UPagination
            v-if="templates.data.value.total > pageSize"
            v-model:page="page"
            :total="templates.data.value.total"
            :items-per-page="pageSize"
          />
        </template>
      </div>
    </template>
  </UDashboardPanel>
</template>
