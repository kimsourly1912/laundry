<script setup lang="ts">
/**
 * The temporary password box: shown as plain text (the platform reads it out to the owner) with a
 * button that fills in a random one. Other attributes go to the underlying UInput.
 */
const password = defineModel<string>({ default: '' })
const { t } = useI18n()
</script>

<template>
  <UInput
    v-model="password"
    autocomplete="new-password"
    autocapitalize="none"
    spellcheck="false"
  >
    <template #trailing>
      <UButton
        icon="i-lucide-wand-sparkles"
        color="neutral"
        variant="link"
        size="sm"
        :aria-label="t('common.actions.generatePassword')"
        @click="password = generatePassword()"
      />
    </template>
  </UInput>
</template>
