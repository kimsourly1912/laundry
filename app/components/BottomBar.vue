<script setup lang="ts">
/**
 * A page's primary action in thumb reach (docs/standards/responsive-layout.md → Page anatomy). Put it
 * in the `UDashboardPanel`'s `#footer` slot: it is in the page's flow, below the scrolling body and
 * above the tab bar, so the body always ends above it and needs no spacer. One per page. Buttons keep
 * their content width and sit at the right of the `max-w-page` column (tailwind.css); the bar is as
 * tall as its content.
 */
</script>

<template>
  <div
    data-bottom-bar
    class="shrink-0 border-t border-default bg-default py-3"
  >
    <div class="flex flex-wrap items-center justify-end gap-2">
      <slot />
    </div>
  </div>
</template>
