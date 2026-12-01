<script setup lang="ts">
/**
 * A password box with a button that shows or hides what was typed. Other attributes (`autocomplete`,
 * `class`, `name`) go to the underlying UInput.
 */
const password = defineModel<string>({ default: '' })
const { t } = useI18n()
const visible = ref(false)
</script>

<template>
  <UInput
    v-model="password"
    :type="visible ? 'text' : 'password'"
    autocapitalize="none"
    spellcheck="false"
  >
    <template #trailing>
      <UButton
        :icon="visible ? 'i-lucide-eye-off' : 'i-lucide-eye'"
        color="neutral"
        variant="link"
        size="sm"
        :aria-label="visible ? t('common.actions.hidePassword') : t('common.actions.showPassword')"
        :aria-pressed="visible"
        @click="visible = !visible"
      />
    </template>
  </UInput>
</template>
