<script setup lang="ts">
import type { OrderDetail } from '#shared/contracts/orders'
import { drawNativeSvg, inspectNativeSvg } from '#shared/slip/native-svg'
import { svgTemplateFields } from '#shared/slip/svg-template-design'
import { imagesOf } from '#shared/slip/svg'
import type { SlipFill } from '#shared/slip/values'
import { checkFill } from '#shared/slip/values'
import { emptyFill, fillData, fillSteps, fillTotals, problemKey, useSlipText } from '~/features/slip-fill'
import { useShopSettings } from '~/features/shop-settings'
import { useOrderTemplates } from '../composables/useOrderTemplates'
import { carryFill, serverProblems, shopToday, startingTemplate, toCreateRequest } from '../utils/order-form'
import type { prepareHtmlDraft } from '../utils/render-draft'
import SlipDraftPreview from './SlipDraftPreview.vue'
import SlipFillForm from './SlipFillForm.vue'

const { t, te } = useI18n()
const route = useRoute()
const router = useRouter()
const { supportUrl } = useRuntimeConfig().public
const templates = useOrderTemplates()
const settings = useShopSettings()
const replacementId = typeof route.query.replace === 'string' ? route.query.replace : undefined
const original = useApiQuery(
  `orders:replacement:${replacementId ?? 'new'}`,
  () => replacementId ? apiFetch<OrderDetail>(`/shop/orders/${encodeURIComponent(replacementId)}`) : Promise.resolve(null),
)

const selectedId = ref<string>()
watch([() => templates.data.value, () => route.query.template], ([list, requested]) => {
  if (list) selectedId.value = startingTemplate(list, typeof requested === 'string' ? requested : selectedId.value)?.templateId
}, { immediate: true })
const template = computed(() => templates.data.value?.find(item => item.templateId === selectedId.value))
const artwork = computed(() => !!template.value && template.value.design.html === undefined)
const native = computed(() => {
  const design = template.value?.design
  if (design?.svgSource === undefined) return undefined
  const fields = svgTemplateFields(design)
  const result = inspectNativeSvg(design.svgSource, fields)
  return { ...result, fields }
})
const slipText = useSlipText(() => artwork.value || Boolean(native.value))
const templateItems = computed(() => (templates.data.value ?? []).map(item => ({ label: item.name, value: item.templateId })))
const steps = computed(() => template.value ? fillSteps(template.value.design) : [])

const fill = ref<SlipFill>(emptyFill())
/** "6 pcs · 3.5 kg" in the action bar, once something is counted. */
const summary = computed(() => {
  const { pieces, kg } = fillTotals(steps.value, fill.value)
  return [pieces ? t('slipFill.pieces', { count: pieces }, pieces) : '', kg ? t('slipFill.kilograms', { count: kg }) : ''].filter(Boolean).join(' · ')
})
const showProblems = ref(false)
const serverErrors = ref<Record<string, string>>({})
const slipUpdated = ref(false)
const form = useTemplateRef('form')
const previewHeading = useTemplateRef('previewHeading')
const problems = computed(() => template.value && showProblems.value ? checkFill(template.value.design, fill.value) : {})

const previewing = ref(false)
const rendering = ref(false)
const previewFailed = ref(false)
const previewUrl = ref<string>()
const renderer = shallowRef<Awaited<ReturnType<typeof prepareHtmlDraft>>>()
const artworkUrls = shallowRef<ReadonlyMap<string, string>>()
const retryAssets = ref(0)
const copiedOriginal = ref(false)
let renderRequest = 0

const shop = computed(() => {
  const value = settings.data.value
  return value && { name: value.name, phone: value.phone, address: value.address, logoImageId: null, currency: value.currency }
})
const draft = computed(() => shop.value && fillData(fill.value, { shop: shop.value, date: shopToday() }))
const imageHref = (id: string) => artworkUrls.value?.get(id)

function clearPreview() {
  renderRequest++
  rendering.value = false
  previewFailed.value = false
  previewing.value = false
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = undefined
}

watch([template, retryAssets], ([current], previous, onCleanup) => {
  renderer.value = undefined
  artworkUrls.value = undefined
  if (current !== previous?.[0]) {
    clearPreview()
    serverErrors.value = {}
    if (current) fill.value = carryFill(fill.value, current.design)
  }
  if (!current || current.design.svgSource !== undefined || !import.meta.client) return
  let stale = false
  const urls = new Map<string, string>()
  const controller = new AbortController()
  onCleanup(() => {
    stale = true
    controller.abort()
    for (const url of urls.values()) URL.revokeObjectURL(url)
  })
  const href = (id: string) => `/api/shop/templates/${current.templateId}/images/${id}`
  const prepare = async () => {
    if (current.design.html !== undefined) {
      const module = await import('../utils/render-draft')
      const render = await module.prepareHtmlDraft(current.design, href)
      if (!stale) renderer.value = render
      return
    }
    await Promise.all(imagesOf(current.design).map(async (id) => {
      const response = await fetch(href(id), { signal: controller.signal })
      if (!response.ok) throw new Error(`Slip image failed to load (${response.status})`)
      const blob = await response.blob()
      if (!stale) urls.set(id, URL.createObjectURL(blob))
    }))
    if (!stale) artworkUrls.value = urls
  }
  void prepare().catch(() => {
    if (!stale) previewFailed.value = true
  })
}, { immediate: true })

watch([original.data, template, settings.data], ([savedSlip, current, shopSettings]) => {
  if (!savedSlip || !current || !shopSettings || copiedOriginal.value) return
  fill.value = carryFill({
    values: savedSlip.values,
    phone: savedSlip.phone ?? '',
    amount: savedSlip.shop.currency === shopSettings.currency ? savedSlip.amount : null,
    paid: savedSlip.paid,
  }, current.design)
  copiedOriginal.value = true
}, { immediate: true })

watch(fill, (next, before) => {
  for (const key of Object.keys(serverErrors.value)) {
    const changed = key === 'phone' ? next.phone !== before.phone : key === 'amount' ? next.amount !== before.amount : next.values[key] !== before.values[key]
    if (changed) serverErrors.value = Object.fromEntries(Object.entries(serverErrors.value).filter(([item]) => item !== key))
  }
})
onBeforeUnmount(clearPreview)

/** The first field with a problem in page order (the form's sections, D53), focused and in view. */
async function focusProblem() {
  const withProblem = new Set(steps.value.filter(step => problems.value[problemKey(step)] || serverErrors.value[problemKey(step)]).map(step => step.key))
  if (!withProblem.size) return
  await nextTick()
  const field = Array.from(form.value?.querySelectorAll<HTMLElement>('[data-field]') ?? []).find(element => withProblem.has(element.dataset.field ?? ''))
  const control = field?.querySelector<HTMLElement>('input:not([type="hidden"]), [role="checkbox"], [role="radio"], button[aria-pressed]')
  control?.focus()
  field?.scrollIntoView({ block: 'nearest' })
}

const assetsReady = computed(() => {
  if (native.value) return Boolean(slipText.text.value && native.value.drawing && !native.value.issues.length)
  return artwork.value ? Boolean(slipText.text.value && artworkUrls.value) : Boolean(renderer.value)
})
const assetError = computed(() => previewFailed.value || (artwork.value && slipText.failed.value) || Boolean(native.value?.issues.length))

function retryPreview() {
  previewFailed.value = false
  if (artwork.value) {
    if (slipText.failed.value) void slipText.reload()
    if (!native.value && !artworkUrls.value) retryAssets.value++
  }
  else if (!renderer.value) retryAssets.value++
  else void openPreview()
}

async function openPreview() {
  if (!template.value || !draft.value || !assetsReady.value || rendering.value) return
  showProblems.value = true
  if (Object.keys(problems.value).length || Object.keys(serverErrors.value).length) {
    await focusProblem()
    return
  }
  previewFailed.value = false
  const request = ++renderRequest
  const vector = native.value
  const text = slipText.text.value
  const render = renderer.value
  if (vector?.drawing && text) {
    const svg = drawNativeSvg({ drawing: vector.drawing, fields: vector.fields, data: draft.value, text })
    previewUrl.value = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  }
  else if (render) {
    rendering.value = true
    try {
      const svg = await render(draft.value)
      if (request !== renderRequest) return
      if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    }
    catch {
      if (request === renderRequest) previewFailed.value = true
      return
    }
    finally {
      if (request === renderRequest) rendering.value = false
    }
  }
  previewing.value = true
  await nextTick()
  previewHeading.value?.focus()
}

const submissionKey = crypto.randomUUID()
const saved = ref(false)
const save = useMutation((body: ReturnType<typeof toCreateRequest>) => apiFetch<OrderDetail>('/shop/orders', {
  method: 'POST',
  body,
  headers: { 'Idempotency-Key': submissionKey },
}), { inline: true, invalidate: ['orders'] })
const dirty = computed(() => !saved.value && !save.pending.value && (Object.keys(fill.value.values).length > 0 || fill.value.phone.trim() !== '' || fill.value.amount !== null || fill.value.paid))
useUnsavedChanges(() => dirty.value)
onBeforeRouteUpdate((to, from) => {
  if (to.query.replace !== from.query.replace && dirty.value && !window.confirm(t('common.unsaved.leave'))) return false
})

const failure = computed(() => {
  const error = save.error.value
  if (!error || error.code === 'TEMPLATE_CHANGED' || error.code === 'SLIP_VALUES_INVALID') return undefined
  return errorText(error, t, te)
})
const saveError = useTemplateRef('saveError')
watch(failure, (message) => {
  if (message) saveError.value?.$el.focus()
}, { flush: 'post' })

async function submit() {
  const current = template.value
  if (!previewing.value || !current || save.pending.value || saved.value) return
  slipUpdated.value = false
  const previous = original.data.value
  if (replacementId && (!previous || previous.status === 'cancelled')) return
  const replaces = previous ? { id: previous.id, version: previous.version } : undefined
  const result = await save.execute({ ...toCreateRequest(fill.value, current), replaces })
  if (result.ok) {
    saved.value = true
    await router.replace(`/orders/${result.data.id}`)
  }
  else if (result.error.code === 'TEMPLATE_CHANGED') {
    clearPreview()
    await templates.refresh()
    slipUpdated.value = true
  }
  else if (result.error.code === 'SLIP_VALUES_INVALID') {
    clearPreview()
    serverErrors.value = serverProblems(result.error.fieldErrors)
    await focusProblem()
  }
}

const ready = computed(() => templates.data.value && settings.data.value && (!replacementId || original.data.value))
const loadError = computed(() => templates.error.value ?? settings.error.value ?? original.error.value)
/** The action bar shows with the slip form: loaded, a slip chosen, and not correcting a voided slip. */
const showActions = computed(() => !loadError.value && ready.value && !!template.value && original.data.value?.status !== 'cancelled')
function retryLoad() {
  if (templates.error.value) void templates.refresh()
  if (settings.error.value) void settings.refresh()
  if (original.error.value) void original.refresh()
}
</script>

<template>
  <UDashboardPanel id="fill-slip">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t(previewing ? 'orders.preview.title' : replacementId ? 'orders.correction.action' : 'orders.new.title')"
      />
    </template>

    <template #body>
      <div class="space-y-4">
        <PageLoadError
          v-if="loadError"
          :error="loadError"
          @retry="retryLoad"
        />
        <USkeleton
          v-else-if="!ready"
          class="aspect-10/7 w-full"
        />
        <UEmpty
          v-else-if="original.data.value?.status === 'cancelled'"
          icon="i-lucide-ban"
          :title="t('orders.correction.alreadyVoided')"
          :actions="[{ label: t('orders.list.title'), to: '/orders' }]"
        />
        <UEmpty
          v-else-if="!templates.data.value?.length"
          icon="i-lucide-file-x"
          :title="t('orders.new.noSlipTitle')"
          :description="t('orders.new.noSlipDescription')"
          :actions="supportUrl ? [{ label: t('more.contactSupport'), icon: 'i-lucide-message-circle', to: supportUrl, target: '_blank', external: true }] : []"
          data-testid="no-slip"
        />
        <template v-else>
          <UAlert
            v-if="original.data.value"
            color="warning"
            variant="subtle"
            :title="t('orders.correction.hint', { number: original.data.value.number })"
          />
          <UAlert
            v-if="failure"
            ref="saveError"
            color="error"
            icon="i-lucide-circle-alert"
            :title="failure"
            tabindex="-1"
            data-testid="save-error"
          />
          <UAlert
            v-if="slipUpdated"
            color="warning"
            variant="subtle"
            :title="t('orders.new.slipUpdated')"
          />
          <div
            v-show="!previewing"
            class="space-y-4"
          >
            <UFormField
              v-if="templateItems.length > 1"
              :label="t('orders.new.slip')"
            >
              <USelect
                v-model="selectedId"
                :items="templateItems"
                :placeholder="t('orders.new.chooseSlip')"
                :disabled="rendering"
                class="w-full"
                data-testid="slip-select"
              />
            </UFormField>
            <div
              v-if="template && shop"
              ref="form"
              :key="template.versionId"
              :inert="rendering"
            >
              <SlipFillForm
                v-model="fill"
                :design="template.design"
                :currency="shop.currency"
                :problems="problems"
                :server-errors="serverErrors"
              />
            </div>
            <UAlert
              v-if="assetError"
              color="error"
              variant="subtle"
              :title="t('orders.preview.failed')"
              :actions="[{ label: t('common.actions.retry'), onClick: retryPreview }]"
            />
          </div>
          <section
            v-if="previewing && template && draft"
            class="space-y-3"
            data-testid="unsaved-slip-preview"
          >
            <p
              ref="previewHeading"
              tabindex="-1"
              class="text-sm text-muted"
            >
              {{ t('orders.preview.description') }}
            </p>
            <SlipDraftPreview
              :design="template.design"
              :data="draft"
              :text="slipText.text.value"
              :image-href="imageHref"
              :url="previewUrl"
            />
          </section>
        </template>
      </div>
    </template>

    <template #footer>
      <BottomBar v-if="showActions">
        <template v-if="previewing">
          <UButton
            :label="t('orders.preview.edit')"
            color="neutral"
            variant="outline"
            :disabled="save.pending.value"
            data-testid="edit-slip"
            @click="clearPreview"
          />
          <UButton
            :label="t('orders.new.save')"
            icon="i-lucide-check"
            :loading="save.pending.value"
            data-testid="save-slip"
            @click="submit"
          />
        </template>
        <template v-else>
          <!-- What's entered so far, to check against the bag before Preview (D53). -->
          <p
            v-if="summary"
            class="mr-auto text-sm font-medium text-highlighted tabular-nums"
            data-testid="slip-summary"
          >
            {{ summary }}
          </p>
          <UButton
            :label="t('orders.preview.title')"
            icon="i-lucide-scan-eye"
            :loading="rendering || (!assetsReady && !assetError)"
            :disabled="!assetsReady"
            data-testid="preview-slip"
            @click="openPreview"
          />
        </template>
      </BottomBar>
    </template>
  </UDashboardPanel>
</template>
