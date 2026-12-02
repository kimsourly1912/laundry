<script setup lang="ts">
/**
 * The Design tab (D51): copy the AI prompt and paste the SVG it returns. Once pasted, the paper
 * preview (filled with sample values) comes first, then its problems and Ask AI for changes; the
 * code, formatted for reading and as tall as its content, comes last.
 */
import { SVG_SYSTEM_FIELDS } from '#shared/contracts/svg-slip-template'
import type { SvgAppValue, SvgSlipField } from '#shared/contracts/svg-slip-template'
import type { SvgIssue } from '#shared/slip/native-svg'
import { formatSvg } from '../svg-format'
import { SVG_GENERATION_LAYOUT, svgPromptRules } from '../svg-prompt'

const props = defineProps<{
  name: string
  fields: SvgSlipField[]
  /** The app values the slip prints (D57): the prompt offers only these. */
  appValues: SvgAppValue[]
  /** The SVG's problems, as the AI reads them (the revision prompt). */
  issues: string[]
  /** The same problems, for the plain explanations shown here. */
  problems: SvgIssue[]
  /** Bindings of values of open length without a box (D60): a warning; Publish still runs. */
  unboxed: string[]
  /** The filled paper preview's image URL. */
  picture?: string
  previewFailed: boolean
  readonly?: boolean
}>()
/** `removeField` also takes a chosen app value: the slip stops printing it. `chooseAppValues` ticks the ones the SVG prints. */
const emit = defineEmits<{ reloadPreview: [], openFields: [], removeField: [key: string], chooseAppValues: [keys: SvgAppValue[]] }>()
const svg = defineModel<string>('svg', { required: true })
/** The preview fills every value of open length to its limit (D60). */
const longest = defineModel<boolean>('longest', { default: false })
const { t } = useI18n()
const toast = useToast()
const instructions = ref('')
const fallbackPrompt = ref('')
const pasted = computed(() => Boolean(svg.value.trim()))
const instructionsInput = useTemplateRef('instructionsInput')

/** Problems about fields come in a batch (a template of bedding items the SVG forgot): one card each kind. */
const FIELD_KINDS = new Set<SvgIssue['kind']>(['missing', 'duplicate', 'unknown', 'appMissing', 'unchosen'])
/** Kinds whose chips have ×: a missing field is removed, a missing app value is no longer printed. */
const REMOVABLE_KINDS = new Set<SvgIssue['kind']>(['missing', 'appMissing'])
const isAppValue = (key: string): key is SvgAppValue => (SVG_SYSTEM_FIELDS as readonly string[]).includes(key)

interface ProblemItem {
  id: string
  title: string
  detail: string
  /** The fields a batch is about; a missing one can be removed from its chip. */
  fields: { key: string, label: string, removable: boolean }[]
  /** What × on a chip says: remove the field, or stop printing the app value. */
  removal: 'field' | 'appValue'
  actions: { label: string, icon: string, onClick: () => void }[]
}

/**
 * Each problem in words a shop's admin reads (D51): what is wrong, named by the fields' labels, what
 * to do, and the actions that do it. Field problems of one kind are one card with one Ask AI for all
 * of them. Ask AI adds the precise request to "What should AI change?".
 */
const problemItems = computed((): ProblemItem[] => {
  const items: ProblemItem[] = []
  const labelOf = (key: string) => props.fields.find(item => item.key === key)?.label ?? (isAppValue(key) ? t(`svgTemplates.appValues.${key}`) : key)
  const done = new Set<string>()
  for (const issue of props.problems) {
    if (done.has(issue.kind)) continue
    const actions: ProblemItem['actions'] = []
    if (FIELD_KINDS.has(issue.kind)) {
      done.add(issue.kind)
      const keys = props.problems.flatMap(item => item.kind === issue.kind && item.key ? [item.key] : [])
      const many = keys.length > 1
      const vars = {
        count: keys.length,
        label: labelOf(keys[0] ?? ''),
        key: keys[0] ?? '',
        list: keys.map(key => issue.kind === 'unknown' ? `data-field="${key}"` : `“${labelOf(key)}” (data-field="${key}")`).join(', '),
      }
      const text = (part: string) => t(`svgTemplates.problems.${issue.kind}.${part}${many ? 'Many' : ''}`, vars)
      if (!props.readonly) {
        // An app value printed but not chosen is usually wanted: ticking it is the first fix.
        if (issue.kind === 'unchosen') actions.push({ label: text('choose'), icon: 'i-lucide-check', onClick: () => emit('chooseAppValues', keys.filter(isAppValue)) })
        actions.push({ label: text('action'), icon: 'i-lucide-sparkles', onClick: () => askAi(text('ask')) })
        const only = keys[0]
        if (issue.kind === 'missing' && !many && only) actions.push({ label: t('svgTemplates.problems.removeField'), icon: 'i-lucide-trash-2', onClick: () => emit('removeField', only) })
        if (issue.kind === 'appMissing' && !many && only) actions.push({ label: t('svgTemplates.problems.dontPrint'), icon: 'i-lucide-eye-off', onClick: () => emit('removeField', only) })
        if (issue.kind === 'unknown') actions.push({ label: t('svgTemplates.goFields'), icon: 'i-lucide-list', onClick: () => emit('openFields') })
      }
      items.push({
        id: issue.kind,
        title: text('title'),
        detail: text('detail'),
        fields: many ? keys.map(key => ({ key, label: issue.kind === 'unknown' ? key : labelOf(key), removable: REMOVABLE_KINDS.has(issue.kind) && !props.readonly })) : [],
        removal: issue.kind === 'appMissing' ? 'appValue' : 'field',
        actions,
      })
      continue
    }
    const vars = { key: issue.key ?? '' }
    if (!props.readonly) {
      if (issue.kind === 'schema') actions.push({ label: t('svgTemplates.goFields'), icon: 'i-lucide-list', onClick: () => emit('openFields') })
      else if (issue.kind !== 'empty') actions.push({ label: t(`svgTemplates.problems.${issue.kind}.action`), icon: 'i-lucide-sparkles', onClick: () => askAi(t(`svgTemplates.problems.${issue.kind}.ask`, vars)) })
    }
    items.push({
      id: issue.kind + ':' + (issue.key ?? ''),
      title: t(`svgTemplates.problems.${issue.kind}.title`, vars),
      detail: t(`svgTemplates.problems.${issue.kind}.detail`, vars),
      fields: [],
      removal: 'field',
      actions,
    })
  }
  return items
})

/** The unboxed bindings by label, and as the AI reads them. */
const unboxedLabels = computed(() => props.unboxed.map(key => props.fields.find(item => item.key === key)?.label ?? (isAppValue(key) ? t(`svgTemplates.appValues.${key}`) : key)))
const unboxedList = computed(() => props.unboxed.map((key, index) => `“${unboxedLabels.value[index]}” (data-field="${key}")`).join(', '))

/** Adds a request to "What should AI change?" (once) and takes the admin there. */
function askAi(request: string) {
  if (!instructions.value.includes(request)) instructions.value = [instructions.value.trim(), request].filter(Boolean).join('\n')
  nextTick(() => {
    const input = instructionsInput.value?.textareaRef
    input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    input?.focus({ preventScroll: true })
  })
}

/** A paste is formatted at once: AI output often comes as one long line. */
function onPaste() {
  nextTick(() => {
    svg.value = formatSvg(svg.value)
  })
}

async function copyPrompt(revise: boolean) {
  fallbackPrompt.value = ''
  const prompt = [
    revise ? t('svgTemplates.revisionPrompt') : t('svgTemplates.prompt'),
    svgPromptRules(props.appValues),
    ...(!revise ? [SVG_GENERATION_LAYOUT] : []),
    JSON.stringify({ name: props.name, fields: props.fields, appValues: props.appValues }, null, 2),
    ...(revise ? [instructions.value.trim(), ...props.issues, svg.value] : []),
  ].join('\n\n')
  try {
    await navigator.clipboard.writeText(prompt)
    toast.add({ title: t('svgTemplates.copied'), color: 'success' })
  }
  catch {
    fallbackPrompt.value = prompt
  }
}
</script>

<template>
  <UEmpty
    v-if="!fields.length"
    icon="i-lucide-list-plus"
    :title="t('svgTemplates.designNeedsFields')"
    :actions="[{ label: t('svgTemplates.goFields'), color: 'neutral', variant: 'outline', onClick: () => emit('openFields') }]"
  />
  <div
    v-else
    class="min-w-0 space-y-6"
  >
    <template v-if="pasted">
      <section
        class="space-y-3"
        aria-live="polite"
      >
        <img
          v-if="picture"
          :src="picture"
          :alt="t('svgTemplates.paperPreview')"
          class="max-h-[50vh] w-full rounded-lg border border-default bg-white object-contain"
          data-testid="svg-design-preview"
        >
        <UAlert
          v-else-if="previewFailed"
          color="error"
          :title="t('orders.preview.failed')"
          :actions="[{ label: t('common.actions.retry'), onClick: () => emit('reloadPreview') }]"
        />
        <p
          v-if="picture"
          class="text-xs text-muted"
        >
          {{ t('svgTemplates.sampleNote') }}
        </p>
        <USwitch
          v-if="picture || longest"
          v-model="longest"
          :label="t('svgTemplates.longSample')"
          :description="t('svgTemplates.longSampleHint')"
          data-testid="svg-longest-sample"
        />
        <section
          v-if="problemItems.length"
          class="rounded-lg border border-error/30 bg-error/5 p-4"
          data-testid="svg-problems"
        >
          <h2 class="flex items-center gap-2 text-sm font-semibold text-error">
            <UIcon
              name="i-lucide-circle-alert"
              class="size-4 shrink-0"
            />
            {{ t('svgTemplates.problems.heading', { count: problems.length }, problems.length) }}
          </h2>
          <ul class="mt-1 divide-y divide-error/15">
            <li
              v-for="item in problemItems"
              :key="item.id"
              class="space-y-2 py-3 last:pb-0"
            >
              <p class="text-sm font-medium text-highlighted">
                {{ item.title }}
              </p>
              <p class="text-sm text-muted">
                {{ item.detail }}
              </p>
              <ul
                v-if="item.fields.length"
                class="flex flex-wrap gap-1.5"
                :aria-label="item.title"
              >
                <li
                  v-for="field in item.fields"
                  :key="field.key"
                  class="inline-flex items-center gap-0.5 rounded-full border border-default bg-default py-0.5 pl-2.5 text-xs text-highlighted"
                  :class="field.removable ? 'pr-0.5' : 'pr-2.5'"
                >
                  {{ field.label }}
                  <UButton
                    v-if="field.removable"
                    icon="i-lucide-x"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    class="rounded-full"
                    :aria-label="t(item.removal === 'appValue' ? 'svgTemplates.problems.dontPrintNamed' : 'svgTemplates.problems.removeNamed', { label: field.label })"
                    @click="emit('removeField', field.key)"
                  />
                </li>
              </ul>
              <p
                v-if="item.fields.some(field => field.removable)"
                class="text-xs text-dimmed"
              >
                {{ t(item.removal === 'appValue' ? 'svgTemplates.problems.dontPrintHint' : 'svgTemplates.problems.removeHint') }}
              </p>
              <div
                v-if="item.actions.length"
                class="flex flex-wrap gap-2"
              >
                <UButton
                  v-for="action in item.actions"
                  :key="action.label"
                  :label="action.label"
                  :icon="action.icon"
                  color="neutral"
                  variant="outline"
                  size="sm"
                  @click="action.onClick"
                />
              </div>
            </li>
          </ul>
        </section>
        <section
          v-if="unboxed.length"
          class="space-y-2 rounded-lg border border-warning/30 bg-warning/5 p-4"
          data-testid="svg-unboxed"
        >
          <h2 class="flex items-center gap-2 text-sm font-semibold text-warning">
            <UIcon
              name="i-lucide-triangle-alert"
              class="size-4 shrink-0"
            />
            {{ t('svgTemplates.unboxed.title', { count: unboxed.length }, unboxed.length) }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('svgTemplates.unboxed.detail') }}
          </p>
          <ul
            class="flex flex-wrap gap-1.5"
            :aria-label="t('svgTemplates.unboxed.title', { count: unboxed.length }, unboxed.length)"
          >
            <li
              v-for="(label, index) in unboxedLabels"
              :key="unboxed[index]"
              class="rounded-full border border-default bg-default px-2.5 py-0.5 text-xs text-highlighted"
            >
              {{ label }}
            </li>
          </ul>
          <UButton
            v-if="!readonly"
            :label="t('svgTemplates.unboxed.action')"
            icon="i-lucide-sparkles"
            color="neutral"
            variant="outline"
            size="sm"
            @click="askAi(t('svgTemplates.unboxed.ask', { list: unboxedList }))"
          />
        </section>
      </section>

      <section
        v-if="!readonly"
        class="space-y-3 rounded-lg border border-default p-4"
      >
        <h2 class="text-sm font-semibold text-highlighted">
          {{ t('svgTemplates.askChanges') }}
        </h2>
        <UFormField
          :label="t('svgTemplates.instructions')"
          :description="t('svgTemplates.instructionsHint')"
        >
          <UTextarea
            ref="instructionsInput"
            v-model="instructions"
            :maxlength="1000"
            :rows="2"
            autoresize
            class="w-full"
          />
        </UFormField>
        <div class="flex flex-wrap gap-2">
          <UButton
            :label="t('svgTemplates.copyRevision')"
            icon="i-lucide-copy"
            color="neutral"
            variant="outline"
            @click="copyPrompt(true)"
          />
          <UButton
            :label="t('svgTemplates.copyPromptAgain')"
            color="neutral"
            variant="ghost"
            @click="copyPrompt(false)"
          />
        </div>
      </section>
    </template>

    <ol
      v-else-if="!readonly"
      class="space-y-2"
    >
      <li class="space-y-2">
        <p class="text-sm font-medium text-highlighted">
          {{ t('svgTemplates.stepCopy') }}
        </p>
        <p class="text-sm text-muted">
          {{ t('svgTemplates.stepCopyHint') }}
        </p>
        <UButton
          :label="t('svgTemplates.copyPrompt')"
          icon="i-lucide-copy"
          color="neutral"
          variant="outline"
          @click="copyPrompt(false)"
        />
      </li>
    </ol>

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

    <UFormField
      :label="pasted ? t('svgTemplates.svgCodeTitle') : t('svgTemplates.svgCode')"
      :description="pasted ? undefined : t('svgTemplates.stepPasteHint')"
      :ui="{ labelWrapper: 'items-center' }"
    >
      <template
        v-if="pasted && !readonly"
        #hint
      >
        <UButton
          :label="t('svgTemplates.formatCode')"
          icon="i-lucide-wand-sparkles"
          color="neutral"
          variant="ghost"
          size="xs"
          @click="svg = formatSvg(svg)"
        />
      </template>
      <UTextarea
        v-model="svg"
        :readonly="readonly"
        :rows="pasted ? 4 : 6"
        autoresize
        wrap="off"
        autocapitalize="off"
        :spellcheck="false"
        class="w-full"
        :ui="{ base: 'font-mono text-xs leading-5 whitespace-pre overflow-x-auto' }"
        placeholder="<svg …>"
        data-testid="svg-code"
        @paste="onPaste"
      />
    </UFormField>

    <UEmpty
      v-if="!pasted"
      icon="i-lucide-receipt-text"
      :title="t('svgTemplates.previewEmpty')"
    />
  </div>
</template>
