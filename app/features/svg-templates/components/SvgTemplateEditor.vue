<script setup lang="ts">
/**
 * The slip template editor (D49, D51, D52): Fields · Design · Try it edit the working copy; Versions
 * shows what was published and which shops use it. One view at a time (D50), in the URL.
 * The header says where the template stands (Draft, Published vN, Unpublished changes); the action
 * bar offers only what applies: Save while there are unsaved edits, Publish while the saved draft
 * differs from the last version, and the reason when Publish can't run yet.
 */
import { getDotPath, safeParse } from 'valibot'
import { createSvgTemplateSchema, SVG_SYSTEM_FIELDS } from '#shared/contracts/svg-slip-template'
import type { SvgAppValue, SvgTemplateDetail, SvgTemplateDraft, SvgTemplateVersionDetail, SvgTemplateVersionItem } from '#shared/contracts/svg-slip-template'
import { drawNativeSvg, inspectNativeSvg, unboxedBindings } from '#shared/slip/native-svg'
import type { SlipFill } from '#shared/slip/values'
import { svgTemplateDesign } from '#shared/slip/svg-template-design'
import { emptyFill, fillData, useSlipText } from '~/features/slip-fill'
import { sampleFill } from '../template-fields'
import SvgAppValues from './SvgAppValues.vue'
import SvgTemplateDesign from './SvgTemplateDesign.vue'
import SvgTemplateFields from './SvgTemplateFields.vue'
import SvgTemplateTry from './SvgTemplateTry.vue'
import SvgTemplateVersions from './SvgTemplateVersions.vue'
import { longestText, sampleShop } from '../sample-shop'

const props = defineProps<{ id?: string }>()
const { t, te } = useI18n()
const { can } = useSession()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const editable = computed(() => can('template:write'))

type View = 'fields' | 'design' | 'try' | 'versions'
const VIEWS: View[] = ['fields', 'design', 'try', 'versions']
const view = ref<View>(VIEWS.find(item => item === route.query.view) ?? 'fields')
watch(view, (next) => {
  router.replace({ query: { ...route.query, view: next === 'fields' ? undefined : next } })
})

/** A new slip starts with the shop's name, the slip number and the date ticked (D57); untick what it doesn't print. */
const draft = ref<SvgTemplateDraft>({ name: '', fields: [], appValues: ['shop_name', 'slip_number', 'slip_date'], svg: '' })
const existing = ref<SvgTemplateDetail>()
const baseline = ref(JSON.stringify(draft.value))
const pending = ref(false)
const failure = ref<{ message: string, conflict: boolean }>()
/** Field problems show after the first Save or Publish, then follow every edit. */
const showProblems = ref(false)
const confirming = ref(false)
const confirmVersion = ref(1)
const sample = ref<SlipFill>(emptyFill())
const request = useApiQuery('svg-templates:draft:' + (props.id ?? 'new'), () => props.id ? apiFetch<SvgTemplateDetail>('/platform/slip-templates/' + props.id) : Promise.resolve(null))

function load(saved: SvgTemplateDetail) {
  existing.value = saved
  // A checkbox saved as required before D51 is optional now.
  draft.value = { name: saved.name, fields: saved.fields.map(field => ({ ...field, required: field.type !== 'checkbox' && field.required })), appValues: [...saved.appValues], svg: saved.svg }
  baseline.value = JSON.stringify({ name: saved.name, fields: saved.fields, appValues: saved.appValues, svg: saved.svg })
}
watch(request.data, saved => saved && load(saved), { immediate: true })
const versions = useApiQuery('svg-templates:versions:' + (props.id ?? 'new'), () => props.id ? apiFetch<{ items: SvgTemplateVersionItem[] }>(`/platform/slip-templates/${props.id}/versions`) : Promise.resolve(null))
/** Every shop on a version of this template, with its version: all of them are behind a new one. */
const shopsOnVersions = computed(() => (versions.data.value?.items ?? []).flatMap(version => version.shops.map(shop => ({ ...shop, number: version.number }))))

const changed = computed(() => baseline.value !== JSON.stringify(draft.value))
useUnsavedChanges(() => changed.value && !pending.value)

// --- Checks ---

const checked = computed(() => safeParse(createSvgTemplateSchema, draft.value))
const problems = computed(() => {
  const byField: Record<number, string> = {}
  let name: string | undefined
  let list: string | undefined
  let appValues: string | undefined
  if (!checked.value.success) {
    for (const issue of checked.value.issues) {
      const [root, index] = (getDotPath(issue) ?? '').split('.')
      if (root === 'name') name ??= issue.message
      else if (root === 'fields' && index !== undefined) byField[Number(index)] ??= issue.message
      else if (root === 'fields') list ??= issue.message
      else if (root === 'appValues') appValues ??= issue.message
    }
  }
  return { name, byField, list, appValues, count: Object.keys(byField).length + (name ? 1 : 0) + (list ? 1 : 0) + (appValues ? 1 : 0) }
})
const inspection = computed(() => inspectNativeSvg({ source: draft.value.svg, fields: draft.value.fields, appValues: draft.value.appValues }))
const svgIssues = computed(() => draft.value.svg.trim()
  ? inspection.value.issues.map(issue => t(`svgTemplates.issues.${issue.kind}`, { key: issue.key ?? '' }))
  : [])
/** Values of open length drawn without a box (D60): a warning, not a reason Publish can't run. */
const unboxed = computed(() => inspection.value.drawing ? unboxedBindings(inspection.value.drawing, draft.value.fields) : [])
/** Why Publish can't run yet, and the tab that fixes it. */
const blocked = computed((): { reason: string, view: View } | undefined => {
  if (!checked.value.success) return { reason: t('svgTemplates.blocked.fields'), view: 'fields' }
  if (!draft.value.fields.length) return { reason: t('svgTemplates.blocked.noFields'), view: 'fields' }
  if (!draft.value.svg.trim()) return { reason: t('svgTemplates.blocked.noSvg'), view: 'design' }
  if (!inspection.value.drawing || inspection.value.issues.length) return { reason: t('svgTemplates.blocked.svg'), view: 'design' }
  return undefined
})

// --- Publish state ---

/** What a version freezes: the fields, the app values and the SVG, not the name. */
function publishedPart(value: { fields: unknown, appValues: unknown, svg: string }) {
  return JSON.stringify({ fields: value.fields, appValues: value.appValues, svg: value.svg })
}
const nextVersion = computed(() => (existing.value?.published?.number ?? 0) + 1)
const needsPublish = computed(() => !existing.value?.published
  || existing.value.unpublishedChanges
  || publishedPart(draft.value) !== publishedPart(existing.value))
const status = computed(() => {
  const published = existing.value?.published
  if (!published) return { label: t('svgTemplates.draft'), color: 'neutral' as const, icon: 'i-lucide-file-pen' }
  if (existing.value?.unpublishedChanges) return { label: t('svgTemplates.unpublished', { version: published.number }), color: 'warning' as const, icon: 'i-lucide-circle-dot' }
  return { label: t('svgTemplates.publishedVersion', { version: published.number }), color: 'success' as const, icon: 'i-lucide-circle-check' }
})

// --- Previews ---

const text = useSlipText(() => view.value !== 'fields')
const design = computed(() => svgTemplateDesign(draft.value, inspection.value.drawing))
const ready = computed(() => checked.value.success && Boolean(inspection.value.drawing))
/** The Design preview with every value of open length at its limit (D60). */
const longest = ref(false)
function paper(fill: SlipFill, long = false) {
  const drawing = inspection.value.drawing
  if (!drawing || !text.text.value || !checked.value.success) return undefined
  const data = fillData(fill, {
    code: 'K7M4Q',
    date: '2026-11-30',
    shop: sampleShop(t, { name: draft.value.name, longest: long }),
  })
  return drawNativeSvg({ drawing, fields: draft.value.fields, data, text: text.text.value })
}
/** The longest a Text field takes, from the counter's own design. */
const textLength = computed(() => Math.max(0, ...design.value.elements.map(element => element.type === 'textField' ? element.maxLength : 0)))
const markup = computed(() => {
  if (view.value === 'design') {
    const sampleText = longest.value ? longestText(t('svgTemplates.longSampleText'), textLength.value) : t('svgTemplates.sampleText')
    return paper(sampleFill(draft.value.fields, sampleText), longest.value)
  }
  if (view.value === 'try') return paper(sample.value)
  return undefined
})
const picture = ref<string>()
watch(markup, (value, _, onCleanup) => {
  picture.value = undefined
  if (!value || !import.meta.client) return
  const url = URL.createObjectURL(new Blob([value], { type: 'image/svg+xml' }))
  picture.value = url
  onCleanup(() => URL.revokeObjectURL(url))
}, { immediate: true })

const tabs = computed(() => [
  { label: t('svgTemplates.fields'), value: 'fields', icon: 'i-lucide-list', alert: showProblems.value && problems.value.count > 0 },
  { label: t('svgTemplates.design'), value: 'design', icon: 'i-lucide-pen-tool', alert: svgIssues.value.length > 0 },
  { label: t('svgTemplates.tryIt'), value: 'try', icon: 'i-lucide-smartphone', alert: false },
  ...(props.id ? [{ label: t('svgTemplates.versions.tab'), value: 'versions', icon: 'i-lucide-history', alert: false }] : []),
])
const selectedView = computed({
  get: () => view.value,
  set: (next: string | number) => {
    view.value = VIEWS.find(item => item === next) ?? 'fields'
  },
})

// --- Save and publish ---

async function persist(publish: boolean) {
  if (!editable.value || pending.value) return
  failure.value = undefined
  const current = checked.value
  if (!current.success) {
    showProblems.value = true
    view.value = 'fields'
    return
  }
  pending.value = true
  try {
    let saved = existing.value
    if (!saved || changed.value) {
      saved = saved
        ? await apiFetch<SvgTemplateDetail>('/platform/slip-templates/' + saved.id, { method: 'PATCH', body: { ...current.output, version: saved.version } })
        : await apiFetch<SvgTemplateDetail>('/platform/slip-templates', { method: 'POST', body: current.output })
      load(saved)
    }
    if (publish) {
      saved = await apiFetch<SvgTemplateDetail>('/platform/slip-templates/' + saved.id + '/publish', { method: 'POST', body: { version: saved.version } })
      load(saved)
    }
    confirming.value = false
    await invalidate('svg-templates')
    const behind = publish ? shopsOnVersions.value.filter(shop => shop.number < (saved?.published?.number ?? 0)).length : 0
    toast.add({
      title: publish ? t('svgTemplates.published', { version: saved.published?.number ?? 1 }) : t('svgTemplates.saved'),
      description: behind ? t('svgTemplates.versions.behind', { count: behind }, behind) : undefined,
      color: 'success',
      actions: behind && props.id ? [{ label: t('svgTemplates.versions.show'), color: 'neutral', variant: 'outline', onClick: () => { view.value = 'versions' } }] : undefined,
    })
    if (!props.id) {
      await navigateTo({ path: '/platform/slip-template/' + saved.id, query: { view: view.value === 'fields' ? undefined : view.value } }, { replace: true })
    }
  }
  catch (error) {
    confirming.value = false
    failure.value = { message: errorText(error, t, te), conflict: ApiError.from(error).code === 'VERSION_CONFLICT' }
  }
  finally {
    pending.value = false
  }
}

const isAppValue = (key: string): key is SvgAppValue => (SVG_SYSTEM_FIELDS as readonly string[]).includes(key)

/**
 * Design's Remove field: the slip doesn't need a field the SVG has no place for. For a chosen app
 * value the SVG lacks, the slip stops printing it (D57).
 */
function removeField(key: string) {
  if (isAppValue(key)) {
    draft.value.appValues = draft.value.appValues.filter(value => value !== key)
    toast.add({ title: t('svgTemplates.problems.notPrinted', { label: t(`svgTemplates.appValues.${key}`) }), color: 'success' })
    return
  }
  const field = draft.value.fields.find(item => item.key === key)
  draft.value.fields = draft.value.fields.filter(item => item.key !== key)
  if (field) toast.add({ title: t('svgTemplates.problems.removed', { label: field.label }), color: 'success' })
}

/** Design's Print it: the app values the SVG already prints become chosen, in the app's order. */
function chooseAppValues(keys: SvgAppValue[]) {
  const chosen = new Set([...draft.value.appValues, ...keys])
  draft.value.appValues = SVG_SYSTEM_FIELDS.filter(value => chosen.has(value))
}

const hasTotal = computed(() => draft.value.fields.some(field => field.type === 'money'))

/** Copy to editor (D52): an earlier version's fields and SVG become the working copy, unsaved. */
function copyVersion(version: SvgTemplateVersionDetail) {
  draft.value = { name: draft.value.name, fields: version.fields.map(field => ({ ...field })), appValues: [...version.appValues], svg: version.svg }
  view.value = 'design'
  toast.add({ title: t('svgTemplates.versions.copied', { version: version.number }), color: 'success' })
}

async function reload() {
  failure.value = undefined
  await request.refresh()
}
</script>

<template>
  <UDashboardPanel id="svg-template-editor">
    <template #header>
      <UDashboardNavbar :toggle="false">
        <template #leading>
          <BackButton
            fallback="/platform/slip-template"
            :title="t(id ? 'svgTemplates.edit' : 'svgTemplates.create')"
          />
        </template>
        <template #right>
          <UBadge
            v-if="!id || existing"
            :color="status.color"
            :icon="status.icon"
            variant="subtle"
            :label="status.label"
            data-testid="template-status"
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
            :items="tabs"
            :content="false"
            class="w-full"
            :ui="{
              trigger: 'min-w-0 flex-col gap-1 px-1 text-xs sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm',
              leadingIcon: 'size-5 sm:size-4',
              label: 'w-full overflow-visible text-clip sm:w-auto',
            }"
          >
            <!-- A tab with problems gets a dot, not a count: the count is in the tab's own content. -->
            <template #trailing="{ item }">
              <span
                v-if="item.alert"
                class="size-2 shrink-0 rounded-full bg-error ring-2 ring-default"
                :data-testid="'tab-alert-' + item.value"
              >
                <span class="sr-only">{{ t('svgTemplates.tabHasProblems') }}</span>
              </span>
            </template>
          </UTabs>
          <UAlert
            v-if="!editable"
            color="neutral"
            variant="subtle"
            icon="i-lucide-eye"
            :title="t('svgTemplates.readOnly')"
          />
          <UAlert
            v-if="failure"
            color="error"
            variant="subtle"
            icon="i-lucide-circle-alert"
            :title="failure.message"
            :actions="failure.conflict ? [{ label: t('common.actions.reload'), color: 'neutral', variant: 'outline', onClick: reload }] : undefined"
          />
          <div
            v-if="view === 'fields'"
            :inert="pending"
            class="space-y-5"
          >
            <UFormField
              :label="t('svgTemplates.name')"
              :error="showProblems ? problems.name : undefined"
              required
            >
              <UInput
                v-model="draft.name"
                :maxlength="80"
                :disabled="!editable"
                class="w-full"
              />
            </UFormField>
            <SvgTemplateFields
              v-model="draft.fields"
              :problems="showProblems ? problems.byField : {}"
              :list-problem="showProblems ? problems.list : undefined"
              :readonly="!editable"
            />
            <SvgAppValues
              v-model="draft.appValues"
              :has-total="hasTotal"
              :error="problems.appValues"
              :readonly="!editable"
            />
          </div>
          <SvgTemplateDesign
            v-else-if="view === 'design'"
            v-model:svg="draft.svg"
            v-model:longest="longest"
            :inert="pending"
            :unboxed="unboxed"
            :name="draft.name"
            :fields="draft.fields"
            :app-values="draft.appValues"
            :issues="svgIssues"
            :problems="draft.svg.trim() ? inspection.issues : []"
            :picture="picture"
            :preview-failed="text.failed.value"
            :readonly="!editable"
            @reload-preview="text.reload"
            @open-fields="view = 'fields'"
            @remove-field="removeField"
            @choose-app-values="chooseAppValues"
          />
          <SvgTemplateVersions
            v-else-if="view === 'versions' && id"
            :template-id="id"
            :versions="versions.data.value?.items"
            :editable="editable"
            @copy="copyVersion"
            @changed="versions.refresh()"
          />
          <SvgTemplateTry
            v-else
            v-model:sample="sample"
            :design="design"
            :fields="draft.fields"
            :ready="ready"
            :picture="picture"
            :preview-failed="text.failed.value"
            @reload-preview="text.reload"
            @open-design="view = 'design'"
          />
        </template>
      </div>
    </template>
    <template #footer>
      <BottomBar v-if="editable && !request.error.value && !(id && !existing)">
        <UButton
          v-if="needsPublish && blocked"
          :label="blocked.reason"
          color="neutral"
          variant="link"
          class="mr-auto min-w-0 px-0 text-left whitespace-normal"
          :disabled="view === blocked.view"
          data-testid="publish-blocked"
          @click="view = blocked.view"
        />
        <p
          v-else-if="!needsPublish && !changed"
          class="mr-auto flex items-center gap-1.5 text-sm text-muted"
          data-testid="template-up-to-date"
        >
          <UIcon
            name="i-lucide-circle-check"
            class="size-4 text-success"
          />
          {{ t('svgTemplates.upToDate', { version: existing?.published?.number ?? 1 }) }}
        </p>
        <UButton
          v-if="changed || !existing"
          :label="t('svgTemplates.save')"
          :color="needsPublish ? 'neutral' : 'primary'"
          :variant="needsPublish ? 'outline' : 'solid'"
          :loading="pending && !confirming"
          :disabled="pending"
          @click="persist(false)"
        />
        <UButton
          v-if="needsPublish"
          :label="t('svgTemplates.publish', { version: nextVersion })"
          :disabled="Boolean(blocked) || pending"
          @click="confirmVersion = nextVersion; confirming = true"
        />
      </BottomBar>
      <!-- The number is fixed on open: the dialog says the same while it fades after Publish. -->
      <UModal
        :open="confirming"
        :title="t('svgTemplates.publishTitle', { version: confirmVersion })"
        :description="confirmVersion === 1 ? t('svgTemplates.publishFirstHint') : t('svgTemplates.publishNextHint', { previous: confirmVersion - 1, version: confirmVersion })"
        :dismissible="!pending"
        @update:open="open => { if (!open) confirming = false }"
      >
        <template
          v-if="shopsOnVersions.length"
          #body
        >
          <p class="text-sm text-muted">
            {{ t('svgTemplates.versions.stayHint') }}
          </p>
          <ul class="mt-2 space-y-1 text-sm">
            <li
              v-for="shop in shopsOnVersions"
              :key="shop.id"
              class="flex items-center gap-2"
            >
              <UIcon
                name="i-lucide-store"
                class="size-4 text-muted"
              />
              <span class="text-highlighted">{{ shop.name }}</span>
              <span class="text-muted">v{{ shop.number }}</span>
            </li>
          </ul>
        </template>
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton
              :label="t('common.actions.cancel')"
              color="neutral"
              variant="ghost"
              :disabled="pending"
              @click="confirming = false"
            />
            <UButton
              :label="t('svgTemplates.publish', { version: confirmVersion })"
              :loading="pending"
              data-testid="confirm-publish"
              @click="persist(true)"
            />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
