/** The templates feature's public API (docs/server/architecture.md → Features). */
export { renderSlipPng } from './templates.render'
export { activeSlipFields, orderableVersion, orderableVersionGuards, shopSlipTemplate, versionsById } from './shop-templates.service'
export type { OrderableVersion } from './shop-templates.service'
export { templateChangedForOrder } from './templates.errors'
export { activateSvgTemplate, createSvgTemplate, getShopActiveSvg, getSvgTemplate, getSvgVersion, listSvgTemplates, listSvgVersions, moveShopsToVersion, publishSvgTemplate, shopSlipStatuses, updateSvgTemplate } from './svg-templates.service'
