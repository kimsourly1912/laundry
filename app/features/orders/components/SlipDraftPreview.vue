<script setup lang="ts">
import type { SlipData, SlipDesign } from '#shared/contracts/slip-design'
import type { SlipText } from '#shared/slip/text'
import { SlipSvg } from '~/features/slip-fill'

defineProps<{
  design: SlipDesign
  data: SlipData
  text?: SlipText
  imageHref: (id: string) => string | undefined
  url?: string
}>()

const { t } = useI18n()
const zoom = ref(100)
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap justify-end gap-1">
      <UButton
        icon="i-lucide-minus"
        color="neutral"
        variant="outline"
        :aria-label="t('orders.preview.zoomOut')"
        :disabled="zoom === 100"
        @click="zoom -= 25"
      />
      <UButton
        :label="t('orders.preview.fit')"
        color="neutral"
        variant="outline"
        @click="zoom = 100"
      />
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        :aria-label="t('orders.preview.zoomIn')"
        :disabled="zoom === 200"
        @click="zoom += 25"
      />
    </div>
    <div
      class="max-h-[65vh] overflow-auto rounded-lg bg-elevated p-2 focus-visible:outline-primary"
      role="region"
      tabindex="0"
      :aria-label="t('orders.preview.title')"
    >
      <div
        class="mx-auto overflow-hidden bg-white shadow-sm ring-1 ring-default"
        :style="{ width: `${zoom}%`, maxWidth: `min(${design.width * zoom / 100}px, ${60 * design.width / design.height * zoom / 100}vh)`, aspectRatio: `${design.width} / ${design.height}` }"
        :role="url ? undefined : 'img'"
        :aria-label="url ? undefined : t('orders.slip.label')"
        data-testid="draft-artwork"
      >
        <img
          v-if="url"
          :src="url"
          :alt="t('orders.slip.label')"
          class="size-full object-contain"
        >
        <SlipSvg
          v-else-if="text"
          :design="design"
          :data="data"
          :text="text"
          :image-href="imageHref"
          id-prefix="draft-slip"
        />
      </div>
    </div>
  </div>
</template>
