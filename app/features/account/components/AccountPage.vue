<script setup lang="ts">
/** Account (spec §4): change password, "sign out other devices". */
import ChangePasswordForm from './ChangePasswordForm.vue'

const { t } = useI18n()
const { me } = useSession()

interface SessionRow {
  token: string
}
const sessions = useApiQuery('account:sessions', () => apiFetch<SessionRow[]>('/auth/list-sessions'))
// The list includes this device.
const others = computed(() => Math.max(0, (sessions.data.value?.length ?? 1) - 1))

const signOutOthers = useMutation(() => apiFetch('/auth/revoke-other-sessions', { method: 'POST', body: {} }), {
  invalidate: ['account'],
  success: () => t('account.page.signedOutOthers'),
})
</script>

<template>
  <UDashboardPanel id="account">
    <template #header>
      <UDashboardNavbar :toggle="false">
        <template #leading>
          <!-- Level 2 under More, in either area (D50). -->
          <BackButton
            :fallback="me?.platformRole ? '/platform/more' : '/more'"
            :title="t('account.page.title')"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="space-y-6">
        <p class="text-sm text-muted">
          {{ t('account.page.signedInAs', { username: me?.user.username }) }}
        </p>

        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon
                name="i-lucide-key-round"
                class="size-5 text-primary"
              />
              <h2 class="font-semibold text-highlighted">
                {{ t('account.changePassword.title') }}
              </h2>
            </div>
          </template>
          <ChangePasswordForm @changed="sessions.refresh()" />
        </UCard>

        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon
                name="i-lucide-monitor-smartphone"
                class="size-5 text-primary"
              />
              <h2 class="font-semibold text-highlighted">
                {{ t('account.page.devices') }}
              </h2>
            </div>
          </template>
          <div class="space-y-4">
            <PageLoadError
              v-if="sessions.error.value"
              :error="sessions.error.value"
              @retry="sessions.refresh()"
            />
            <USkeleton
              v-else-if="sessions.loading.value"
              class="h-5 w-48"
            />
            <p
              v-else
              class="text-sm"
            >
              {{ t('account.page.devicesCount', others) }}
            </p>
            <UButton
              :label="t('account.page.signOutOthers')"
              icon="i-lucide-monitor-smartphone"
              color="neutral"
              variant="outline"
              :disabled="!others"
              :loading="signOutOthers.pending.value"
              @click="signOutOthers.execute(undefined)"
            />
          </div>
        </UCard>
      </div>
    </template>
  </UDashboardPanel>
</template>
