/**
 * The template tables' stored values (data-model → templates, images). The routes that wrote
 * legacy artwork and HTML templates and uploaded images were removed after cutover (plan §4); the
 * tables and their checks stay, since saved slips point at their versions.
 */

export const TEMPLATE_STATUSES = ['draft', 'published', 'archived'] as const
export type TemplateStatus = typeof TEMPLATE_STATUSES[number]

export const IMAGE_TYPES = ['image/png', 'image/jpeg'] as const
export const IMAGE_MAX_BYTES = 1024 * 1024
export const IMAGE_MIN_SIDE = 200
export const IMAGE_MAX_SIDE = 2000
