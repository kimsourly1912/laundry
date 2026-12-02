<script setup lang="ts">
import type { SlipDesign } from '#shared/contracts/slip-design'

/** The filled slip before saving: the SVG drawn in the browser, as an image URL, with a quarter-turn button. */
const props = defineProps<{
  design: SlipDesign
  url: string
}>()

const { t } = useI18n()
const rotated = ref(false)

// A quarter turn swaps width and height; the image is laid out sideways inside the swapped box.
const box = computed(() => {
  const { width, height } = props.design
  const [w, h] = rotated.value ? [height, width] : [width, height]
  return { maxWidth: `min(${w}px, ${70 * w / h}vh)`, aspectRatio: `${w} / ${h}` }
})
const imageStyle = computed(() => {
  const { width, height } = props.design
  return rotated.value
    ? { position: 'absolute' as const, top: '50%', left: '50%', width: `${100 * width / height}%`, height: `${100 * height / width}%`, transform: 'translate(-50%, -50%) rotate(90deg)' }
    : undefined
})
</script>

<template>
  <div class="relative mx-auto">
    <div
      class="relative mx-auto overflow-hidden rounded-md bg-white shadow-lg ring-1 ring-default"
      :style="box"
      data-testid="draft-artwork"
    >
      <img
        :src="url"
        :alt="t('orders.slip.label')"
        :class="rotated ? 'max-w-none object-contain' : 'size-full object-contain'"
        :style="imageStyle"
      >
    </div>
    <div class="mt-3 flex justify-center">
      <UButton
        icon="i-lucide-rotate-cw"
        :label="t('orders.preview.rotate')"
        color="neutral"
        variant="outline"
        data-testid="rotate-slip"
        @click="rotated = !rotated"
      />
    </div>
  </div>
</template>
