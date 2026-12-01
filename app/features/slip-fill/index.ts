/**
 * Filling a slip in the browser (plan §3): the form's steps and sections, the count input, and the
 * fonts the SVG preview shapes text with. The template editor's Try it and New slip share them.
 */
export { default as SlipCountInput } from './components/SlipCountInput.vue'
export { useSlipText } from './composables/useSlipText'
export { emptyFill, fillData, fillSteps, problemKey, problemMessage, stepOf } from './utils/fill'
export type { FillStep } from './utils/fill'
export { fillSections, fillTotals, isCountStep, sectionOf } from './utils/sections'
export type { FillSection, FillSectionId } from './utils/sections'
