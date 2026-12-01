<script setup lang="ts">
/** A titled block on the shop page: heading and one line above, content in a bordered card. */
defineProps<{ title: string, description?: string, danger?: boolean }>()
</script>

<template>
  <section class="space-y-2">
    <div class="px-1">
      <h2 class="text-sm font-semibold text-highlighted">
        {{ title }}
      </h2>
      <p
        v-if="description"
        class="text-sm text-muted"
      >
        {{ description }}
      </p>
    </div>
    <div
      class="space-y-4 rounded-lg border p-4"
      :class="danger ? 'border-error/40' : 'border-default'"
    >
      <slot />
    </div>
  </section>
</template>
