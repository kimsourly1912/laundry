<script setup lang="ts">
import type { OrderDetail, TotalSource } from '#shared/contracts/orders'
import { drawNativeSvg, inspectNativeSvg, shortenedBindings } from '#shared/slip/native-svg'
import { svgTemplateFields } from '#shared/slip/svg-template-design'
import type { SlipFill } from '#shared/slip/values'
import { checkFill } from '#shared/slip/values'
import { emptyFill, fillData, fillSteps, fillTotals, problemKey, useSlipText } from '~/features/slip-fill'
import { useShopSettings } from '~/features/shop-settings'
import { usePriceList } from '~/features/prices'
import { useSlipTemplate } from '../composables/useSlipTemplate'
import { carryFill, serverProblems, shopToday, toCreateRequest } from '../utils/order-form'
import SlipDraftPreview from './SlipDraftPreview.vue'
import SlipFillForm from './SlipFillForm.vue'

const { t, te } = useI18n()
const route = useRoute()
const router = useRouter()
const { supportUrl } = useRuntimeConfig().public
const slipTemplate = useSlipTemplate()
const settings = useShopSettings()
const priceList = usePriceList()
const replacementId = typeof route.query.replace === 'string' ? route.query.replace : undefined
const original = useApiQuery(
  `orders:replacement:${replacementId ?? 'new'}`,
  () => replacementId ? apiFetch<OrderDetail>(`/shop/orders/${encodeURIComponent(replacementId)}`) : Promise.resolve(null),
)

/** The shop's activated version (D52); `null` before the platform activates one. */
const template = computed(() => slipTemplate.data.value?.active ?? undefined)
const native = computed(() => {
  const design = template.value?.design
  if (design?.svgSource === undefined) return undefined
  const fields = svgTemplateFields(design)
  const result = inspectNativeSvg({ source: design.svgSource, fields })
  return { ...result, fields }
})
const slipText = useSlipText(() => Boolean(native.value))
const steps = computed(() => template.value ? fillSteps(template.value.design) : [])

const fill = ref<SlipFill>(emptyFill())
/** Total follows the shop's prices until the owner types over it (D56); a correction keeps the original's amount. */
const totalSource = ref<TotalSource>(replacementId ? 'manual' : 'calculated')
/** The prices in cents by item key (D59: dollars only). */
const prices = computed(() => {
  const list = priceList.data.value
  if (!list) return undefined
  return new Map(list.items.flatMap(item => item.amount === null ? [] : [[item.key, item.amount] as const]))
})
const pricesUpdated = ref(false)
/** "6 pcs · 3.5 kg" in the action bar, once something is counted, and the Total under it (D61). */
const summary = computed(() => {
  const { pieces, kg } = fillTotals(steps.value, fill.value)
  return [pieces ? t('slipFill.pieces', { count: pieces }, pieces) : '', kg ? t('slipFill.kilograms', { count: kg }) : ''].filter(Boolean).join(' · ')
})
const summaryTotal = computed(() => {
  const amount = fill.value.amount
  return amount !== null && amount >= 0 ? formatMoney(amount, 'USD') : undefined
})
const showProblems = ref(false)
const serverErrors = ref<Record<string, string>>({})
const slipUpdated = ref(false)
const form = useTemplateRef('form')
const previewHeading = useTemplateRef('previewHeading')
/** A dollar Total is at most 100 dollars (10,000 cents); shown as soon as it's typed, and it blocks Save. */
const TOTAL_MAX_CENTS = 10_000
const overTotalMax = computed(() => (fill.value.amount ?? 0) > TOTAL_MAX_CENTS)
const problems = computed(() => {
  const found = template.value && showProblems.value ? checkFill(template.value.design, fill.value) : {}
  return overTotalMax.value ? { ...found, amount: { code: 'range' as const, min: 0, max: TOTAL_MAX_CENTS / 100 } } : found
})

const previewing = ref(false)
const previewFailed = ref(false)
const previewUrl = ref<string>()
/** The values the preview cut to fit with `…` (D60), by name: the owner sees it before Save. */
const shortened = ref<string[]>([])
const copiedOriginal = ref(false)

const shop = computed(() => {
  const value = settings.data.value
  // The whole profile (D56), as the saved slip's copy will have it: dollars, at the platform's rate (D59).
  return value && { name: value.name, phone: value.phone, phone2: value.phone2, address: value.address, contact: value.contact, note: value.note, exchangeRate: value.exchangeRate, logoImageId: null, currency: 'USD' as const }
})
const draft = computed(() => shop.value && fillData(fill.value, { shop: shop.value, date: shopToday() }))

function clearPreview() {
  previewing.value = false
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = undefined
}

watch(template, (current, previous) => {
  if (current?.versionId === previous?.versionId) return
  clearPreview()
  serverErrors.value = {}
  if (current) fill.value = carryFill(fill.value, current.design)
}, { immediate: true })

watch([original.data, template, settings.data], ([savedSlip, current, shopSettings]) => {
  if (!savedSlip || !current || !shopSettings || copiedOriginal.value) return
  // The replacement is in dollars (D59): a riel original's amount isn't carried, and Total is calculated again.
  const inDollars = savedSlip.shop.currency === 'USD'
  fill.value = carryFill({
    values: savedSlip.values,
    phone: savedSlip.phone ?? '',
    amount: inDollars ? savedSlip.amount : null,
    paid: false,
  }, current.design)
  if (!inDollars) totalSource.value = 'calculated'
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

/** The fonts are loaded and the activated SVG draws (publishing checked it; an old one may not). */
const assetsReady = computed(() => Boolean(slipText.text.value && native.value?.drawing && !native.value.issues.length))
const assetError = computed(() => slipText.failed.value || Boolean(native.value?.issues.length) || (native.value !== undefined && !native.value.drawing))

function retryPreview() {
  if (slipText.failed.value) void slipText.reload()
}

async function openPreview() {
  const vector = native.value
  const text = slipText.text.value
  if (!template.value || !draft.value || !vector?.drawing || !text) return
  showProblems.value = true
  previewFailed.value = false
  if (Object.keys(problems.value).length || Object.keys(serverErrors.value).length) {
    await focusProblem()
    // A problem on a value the form has no field for can't be fixed here: say so instead of doing nothing.
    const placed = steps.value.some(step => problems.value[problemKey(step)] || serverErrors.value[problemKey(step)])
    if (!placed) previewFailed.value = true
    return
  }
  let svg: string
  try {
    const drawn = { drawing: vector.drawing, fields: vector.fields, data: draft.value, text }
    svg = drawNativeSvg(drawn)
    const elements = template.value.design.elements
    shortened.value = shortenedBindings(drawn).map((key) => {
      const element = elements.find(item => item.id === key)
      if (element && 'label' in element && element.label) return element.label
      return te(`orders.preview.values.${key}`) ? t(`orders.preview.values.${key}`) : key
    })
  }
  catch {
    previewFailed.value = true
    return
  }
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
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
const dirty = computed(() => !saved.value && !save.pending.value && (Object.keys(fill.value.values).length > 0 || fill.value.phone.trim() !== '' || fill.value.amount !== null))
useUnsavedChanges(() => dirty.value)
onBeforeRouteUpdate((to, from) => {
  if (to.query.replace !== from.query.replace && dirty.value && !window.confirm(t('common.unsaved.leave'))) return false
})

const failure = computed(() => {
  const error = save.error.value
  if (!error || error.code === 'TEMPLATE_CHANGED' || error.code === 'SLIP_VALUES_INVALID' || error.code === 'PRICES_CHANGED') return undefined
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
  pricesUpdated.value = false
  const previous = original.data.value
  if (replacementId && (!previous || previous.status === 'cancelled')) return
  const replaces = previous ? { id: previous.id, version: previous.version } : undefined
  const result = await save.execute({ ...toCreateRequest({ fill: fill.value, template: current, totalSource: prices.value ? totalSource.value : 'manual' }), replaces })
  if (result.ok) {
    saved.value = true
    await router.replace(`/orders/${result.data.id}`)
  }
  else if (result.error.code === 'TEMPLATE_CHANGED') {
    clearPreview()
    await slipTemplate.refresh()
    slipUpdated.value = true
  }
  else if (result.error.code === 'PRICES_CHANGED') {
    // The calculated Total follows the new prices; the owner checks it and previews again.
    clearPreview()
    await priceList.refresh()
    pricesUpdated.value = true
  }
  else if (result.error.code === 'SLIP_VALUES_INVALID') {
    clearPreview()
    serverErrors.value = serverProblems(result.error.fieldErrors)
    await focusProblem()
  }
}

const ready = computed(() => slipTemplate.data.value && settings.data.value && (!replacementId || original.data.value))
const loadError = computed(() => slipTemplate.error.value ?? settings.error.value ?? original.error.value)
/** The action bar shows with the slip form: loaded, a slip activated, and not correcting a voided slip. */
const showActions = computed(() => !loadError.value && ready.value && !!template.value && original.data.value?.status !== 'cancelled')
function retryLoad() {
  if (slipTemplate.error.value) void slipTemplate.refresh()
  if (settings.error.value) void settings.refresh()
  if (original.error.value) void original.refresh()
}
</script>

<template>
  <UDashboardPanel id="fill-slip">
    <template #header>
      <UDashboardNavbar :toggle="false">
        <template #leading>
          <!-- In the preview, Back returns to the form, not the page. -->
          <UButton
            v-if="previewing"
            :label="t('orders.preview.title')"
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            class="text-base font-semibold text-highlighted"
            :aria-label="`${t('common.actions.back')}: ${t('orders.preview.title')}`"
            :disabled="save.pending.value"
            @click="clearPreview"
          />
          <!-- Always the Today page, not the previous history entry. -->
          <BackButton
            v-else
            to="/"
            :title="t(replacementId ? 'orders.correction.action' : 'orders.new.title')"
          />
        </template>
      </UDashboardNavbar>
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
          v-else-if="!template"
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
            :title="t('orders.correction.hint', { code: original.data.value.code })"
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
          <UAlert
            v-if="pricesUpdated"
            color="warning"
            variant="subtle"
            icon="i-lucide-tag"
            :title="t('orders.total.pricesUpdated')"
            data-testid="prices-updated"
          />
          <div
            v-show="!previewing"
            class="space-y-4"
          >
            <div
              v-if="template && shop"
              ref="form"
              :key="template.versionId"
            >
              <SlipFillForm
                v-model="fill"
                v-model:total-source="totalSource"
                currency="USD"
                :design="template.design"
                :problems="problems"
                :server-errors="serverErrors"
                :prices="prices"
                :rate="settings.data.value?.exchangeRate"
              />
            </div>
            <UAlert
              v-if="assetError || previewFailed"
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
            <UAlert
              v-if="shortened.length"
              color="warning"
              variant="subtle"
              icon="i-lucide-scissors"
              :title="t('orders.preview.shortened.title')"
              :description="t('orders.preview.shortened.description', { list: shortened.join(', ') })"
              data-testid="slip-shortened"
            />
            <div
              ref="previewHeading"
              tabindex="-1"
              class="outline-none"
            >
              <SlipDraftPreview
                v-if="previewUrl"
                :design="template.design"
                :url="previewUrl"
              />
            </div>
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
          <div class="mr-auto flex min-w-0 flex-col">
            <p
              v-if="summaryTotal"
              class="font-semibold text-highlighted tabular-nums"
              data-testid="slip-summary-total"
            >
              {{ summaryTotal }}
            </p>
            <p
              v-if="summary"
              class="text-sm text-muted tabular-nums"
              data-testid="slip-summary"
            >
              {{ summary }}
            </p>
          </div>
          <UButton
            :label="t('orders.preview.title')"
            icon="i-lucide-scan-eye"
            :loading="!assetsReady && !assetError"
            :disabled="!assetsReady"
            data-testid="preview-slip"
            @click="openPreview"
          />
        </template>
      </BottomBar>
    </template>
  </UDashboardPanel>
</template>
