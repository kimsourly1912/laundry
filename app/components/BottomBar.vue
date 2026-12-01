<script setup lang="ts">
/**
 * A page's primary action in thumb reach (docs/standards/responsive-layout.md → Page anatomy): fixed
 * to the bottom inside the `max-w-page` column, with the safe-area inset; on a level-1 page it docks
 * above the tab bar (tailwind.css). One per page. The page puts `<BottomBarSpacer />` last in its
 * body, so nothing hides behind the bar.
 */
</script>

<template>
  <div
    data-bottom-bar
    class="fixed inset-x-0 bottom-0 z-10 border-t border-default bg-default px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
  >
    <div class="mx-auto flex w-full max-w-page flex-wrap items-center justify-end gap-2">
      <slot />
    </div>
  </div>
</template>
