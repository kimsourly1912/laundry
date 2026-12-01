/**
 * The shop's day (spec T14): "today", reports and reminders use Phnom Penh time. Cambodia is
 * UTC+7 all year (no daylight saving), so this needs no time-zone database.
 */
const PHNOM_PENH_OFFSET_MS = 7 * 60 * 60 * 1000

/** The shop's date at `now`, as `2026-11-16`: one reminder per order per such day (spec §8.5). */
export function shopDate(now: Date): string {
  return new Date(now.getTime() + PHNOM_PENH_OFFSET_MS).toISOString().slice(0, 10)
}
