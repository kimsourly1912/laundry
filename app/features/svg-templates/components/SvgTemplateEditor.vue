<script setup lang="ts">
import { safeParse } from 'valibot'
import { createSvgTemplateSchema, SVG_SOURCE_MAX, SVG_SYSTEM_FIELDS } from '#shared/contracts/svg-slip-template'
import type { SvgTemplateDetail, SvgTemplateDraft } from '#shared/contracts/svg-slip-template'
import { drawNativeSvg, inspectNativeSvg } from '#shared/slip/native-svg'
import { svgTemplateDesign } from '#shared/slip/svg-template-design'
import { emptyFill, fillData, fillSteps, useSlipText } from '~/features/slip-fill'
import { SlipFieldEditor } from '~/features/orders'
import { SVG_GENERATION_LAYOUT, SVG_PROMPT_RULES } from '../svg-prompt'
import SvgTemplateFields from './SvgTemplateFields.vue'

const props = defineProps<{ id?: string }>()
const { t, te } = useI18n()
const { can } = useSession()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const editable = computed(() => can('template:write'))
const draft = ref<SvgTemplateDraft>({ name: '', fields: [], svg: '' })
/** One view at a time (responsive-layout §2, D50), kept in the URL: Fields, Code, Preview. */
type View = 'fields' | 'code' | 'preview'
const VIEWS: View[] = ['fields', 'code', 'preview']
const view = ref<View>(VIEWS.find(item => item === route.query.view) ?? 'fields')
/** Code and Preview both work on the drawing. */
const designing = computed(() => view.value !== 'fields')
const existing = ref<SvgTemplateDetail>()
const baseline = ref(JSON.stringify(draft.value))
const pending = ref(false)
const failure = ref('')
const message = ref('')
const instructions = ref('')
const sample = ref(emptyFill())
const sampleCurrency = ref<'KHR' | 'USD'>('KHR')
const picture = ref<string>()
const text = useSlipText(() => designing.value)
const request = useApiQuery('svg-templates:draft:' + (props.id ?? 'new'), () => props.id ? apiFetch<SvgTemplateDetail>('/platform/slip-templates/' + props.id) : Promise.resolve(null))

function load(saved: SvgTemplateDetail) {
  existing.value = saved
  draft.value = { name: saved.name, fields: saved.fields.map(field => ({ ...field })), svg: saved.svg }
  baseline.value = JSON.stringify(draft.value)
}
watch(request.data, saved => saved && load(saved), { immediate: true })
useUnsavedChanges(() => !pending.value && baseline.value !== JSON.stringify(draft.value))

const checked = computed(() => safeParse(createSvgTemplateSchema, draft.value))
const inspection = computed(() => inspectNativeSvg(draft.value.svg, draft.value.fields))
const canPublish = computed(() => checked.value.success && draft.value.fields.length && Boolean(inspection.value.drawing) && !inspection.value.issues.length)
const design = computed(() => svgTemplateDesign(draft.value, inspection.value.drawing))
const sampleSteps = computed(() => checked.value.success ? fillSteps(design.value) : [])
const preview = computed(() => {
  const drawing = inspection.value.drawing
  if (!designing.value || !drawing || !text.text.value || !checked.value.success) return undefined
  const data = fillData(sample.value, {
    number: 42,
    date: '2026-11-30',
    shop: { name: draft.value.name, currency: sampleCurrency.value, phone: null, address: null, logoImageId: null },
  })
  return drawNativeSvg({ drawing, fields: draft.value.fields, data, text: text.text.value })
})

watch(preview, (value, _, onCleanup) => {
  picture.value = undefined
  if (!value || !import.meta.client) return
  const url = URL.createObjectURL(new Blob([value], { type: 'image/svg+xml' }))
  picture.value = url
  onCleanup(() => URL.revokeObjectURL(url))
})
watch(sampleCurrency, () => {
  sample.value = { ...sample.value, amount: null }
})
watch(view, (next) => {
  failure.value = ''
  message.value = ''
  router.replace({ query: { ...route.query, view: next === 'fields' ? undefined : next } })
})
const viewTabs = computed(() => [
  { label: t('svgTemplates.fields'), value: 'fields', icon: 'i-lucide-list' },
  { label: t('svgTemplates.code'), value: 'code', icon: 'i-lucide-code', disabled: !draft.value.fields.length },
  { label: t('svgTemplates.preview'), value: 'preview', icon: 'i-lucide-eye', disabled: !draft.value.fields.length },
])
/** The tabs' model: Code and Preview open only once the fields are valid. */
const selectedView = computed({
  get: () => view.value,
  set: (next: string | number) => {
    if (next === 'fields') view.value = 'fields'
    else openDesign(next === 'preview' ? 'preview' : 'code')
  },
})

function setKey(field: SvgTemplateDraft['fields'][number]) {
  if (field.key || !field.label.trim()) return
  const label = field.label.normalize('NFKD').toLowerCase()
  const base = label.replace(/^[^a-z]+/, '').replace(/[^a-z0-9]+/g, '_').replace(/_+$/, '').slice(0, 32) || 'field'
  const reserved = new Set([...SVG_SYSTEM_FIELDS, 'paid', 'constructor', 'prototype', ...draft.value.fields.map(item => item.key)])
  let key = base
  let suffix = 2
  while (reserved.has(key)) key = base + '_' + suffix++
  field.key = key
}

function fillMissingKeys() {
  for (const field of draft.value.fields) setKey(field)
}

function openDesign(next: Exclude<View, 'fields'> = 'code') {
  fillMissingKeys()
  if (!checked.value.success) {
    failure.value = checked.value.issues[0]?.message ?? t('svgTemplates.invalidFields')
    return
  }
  if (!draft.value.fields.length) {
    failure.value = t('svgTemplates.needField')
    return
  }
  view.value = next
}

function issueText(issue: (typeof inspection.value.issues)[number]) {
  return t(`svgTemplates.issues.${issue.kind}`, { key: issue.key ?? '' })
}

async function copyPrompt(revise: boolean) {
  failure.value = ''
  message.value = ''
  const prompt = [
    revise ? t('svgTemplates.revisionPrompt') : t('svgTemplates.prompt'),
    SVG_PROMPT_RULES,
    ...(!revise ? [SVG_GENERATION_LAYOUT] : []),
    JSON.stringify({ name: draft.value.name, fields: draft.value.fields }, null, 2),
    ...(revise ? [instructions.value.trim(), ...inspection.value.issues.map(issueText), draft.value.svg] : []),
  ].join('\n\n')
  try {
    await navigator.clipboard.writeText(prompt)
    message.value = t('svgTemplates.copied')
  }
  catch {
    fallbackPrompt.value = prompt
  }
}
const fallbackPrompt = ref('')

async function persist(publish: boolean) {
  if (!editable.value || pending.value || (publish && !canPublish.value)) return
  fillMissingKeys()
  const current = checked.value
  failure.value = ''
  message.value = ''
  if (!current.success) {
    failure.value = current.issues[0]?.message ?? t('svgTemplates.invalidFields')
    return
  }
  pending.value = true
  try {
    let saved = existing.value
    if (!saved || baseline.value !== JSON.stringify(draft.value)) {
      saved = saved
        ? await apiFetch<SvgTemplateDetail>('/platform/slip-templates/' + saved.id, { method: 'PATCH', body: { ...current.output, version: saved.version } })
        : await apiFetch<SvgTemplateDetail>('/platform/slip-templates', { method: 'POST', body: current.output })
      load(saved)
    }
    if (publish) {
      saved = await apiFetch<SvgTemplateDetail>('/platform/slip-templates/' + saved.id + '/publish', { method: 'POST', body: { version: saved.version } })
      load(saved)
    }
    await invalidate('svg-templates')
    if (!props.id) {
      await navigateTo({ path: '/platform/slip-template/' + saved.id, query: { view: designing.value ? view.value : undefined } }, { replace: true })
    }
    message.value = t(publish ? 'svgTemplates.published' : 'svgTemplates.saved')
    toast.add({ title: message.value, color: 'success' })
  }
  catch (error) {
    failure.value = errorText(error, t, te)
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <UDashboardPanel id="svg-template-editor">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t(id ? 'svgTemplates.edit' : 'svgTemplates.create')"
      >
        <template #leading>
          <UButton
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            to="/platform/slip-template"
            :aria-label="t('common.actions.back')"
          />
        </template>
        <template #right>
          <UBadge
            v-if="existing?.published"
            color="neutral"
            variant="subtle"
            :label="t('svgTemplates.publishedVersion', { version: existing.published.number })"
          />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <div class="space-y-5">
        <PageLoadError
          v-if="request.error.value"
          :error="request.error.value"
          @retry="request.refresh()"
        />
        <USkeleton
          v-else-if="id && !existing"
          class="h-40 w-full"
        />
        <template v-else>
          <UTabs
            v-model="selectedView"
            :items="viewTabs"
            :content="false"
            class="w-full"
          />
          <UAlert
            v-if="failure"
            color="error"
            :title="failure"
          />
          <p
            v-if="message"
            class="text-sm text-muted"
            role="status"
          >
            {{ message }}
          </p>
          <div
            v-if="view === 'fields'"
            :inert="pending || !editable"
            class="space-y-5"
          >
            <UFormField
              :label="t('svgTemplates.name')"
              required
            >
              <UInput
                v-model="draft.name"
                :maxlength="80"
                class="w-full"
              />
            </UFormField>
            <SvgTemplateFields v-model="draft.fields" />
          </div>
          <section
            v-else-if="view === 'code'"
            :inert="pending"
            class="min-w-0 space-y-4"
          >
            <UButton
              :label="t('svgTemplates.copyPrompt')"
              icon="i-lucide-copy"
              color="neutral"
              variant="outline"
              @click="copyPrompt(false)"
            />
            <UFormField :label="t('svgTemplates.svgCode')">
              <UTextarea
                v-model="draft.svg"
                :readonly="!editable"
                :maxlength="SVG_SOURCE_MAX"
                :rows="12"
                autocapitalize="off"
                :spellcheck="false"
                class="w-full font-mono"
                placeholder="<svg …>"
              />
            </UFormField>
            <ul
              v-if="draft.svg && inspection.issues.length"
              class="space-y-1 text-sm text-error"
              aria-live="polite"
            >
              <li
                v-for="issue in inspection.issues"
                :key="issueText(issue)"
              >
                {{ issueText(issue) }}
              </li>
            </ul>
            <UFormField
              v-if="draft.svg"
              :label="t('svgTemplates.instructions')"
            >
              <UTextarea
                v-model="instructions"
                :maxlength="1000"
                :rows="2"
                class="w-full"
              />
            </UFormField>
            <UButton
              v-if="draft.svg"
              :label="t('svgTemplates.copyRevision')"
              icon="i-lucide-copy"
              color="neutral"
              variant="outline"
              @click="copyPrompt(true)"
            />
            <UFormField
              v-if="fallbackPrompt"
              :label="t('svgTemplates.manualCopy')"
            >
              <UTextarea
                :model-value="fallbackPrompt"
                :rows="8"
                readonly
                class="w-full font-mono"
              />
            </UFormField>
          </section>
          <section
            v-else
            :inert="pending"
            class="min-w-0 space-y-4"
          >
            <h2 class="text-base font-semibold text-highlighted">
              {{ t('svgTemplates.paperPreview') }}
            </h2>
            <img
              v-if="picture"
              :src="picture"
              :alt="t('svgTemplates.paperPreview')"
              class="max-h-[55vh] w-full rounded-lg border border-default bg-white object-contain"
              data-testid="svg-paper-preview"
            >
            <UAlert
              v-else-if="text.failed.value"
              color="error"
              :title="t('orders.preview.failed')"
              :actions="[{ label: t('common.actions.retry'), onClick: text.reload }]"
            />
            <UEmpty
              v-else
              icon="i-lucide-receipt-text"
              :title="t('svgTemplates.previewEmpty')"
            />
            <h2 class="text-base font-semibold text-highlighted">
              {{ t('svgTemplates.ownerForm') }}
            </h2>
            <UFormField :label="t('svgTemplates.sampleCurrency')">
              <USelect
                v-model="sampleCurrency"
                :items="['KHR', 'USD']"
              />
            </UFormField>
            <div class="space-y-3">
              <SlipFieldEditor
                v-for="step in sampleSteps"
                :key="step.key"
                v-model="sample"
                :selected-key="step.key"
                :design="design"
                :currency="sampleCurrency"
                :problems="{}"
                :server-errors="{}"
                plain
              />
            </div>
          </section>
          <BottomBar v-if="editable">
            <UButton
              :label="t('svgTemplates.saveDraft')"
              color="neutral"
              variant="outline"
              :disabled="pending"
              @click="persist(false)"
            />
            <UButton
              v-if="view === 'fields'"
              :label="t('svgTemplates.design')"
              :disabled="pending"
              @click="openDesign()"
            />
            <UButton
              v-else
              :label="t('svgTemplates.publish')"
              :disabled="!canPublish || pending"
              :loading="pending"
              @click="persist(true)"
            />
          </BottomBar>
          <BottomBarSpacer v-if="editable" />
        </template>
      </div>
    </template>
  </UDashboardPanel>
</template>
