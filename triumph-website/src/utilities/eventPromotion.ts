export const promotionMedia = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'poster', label: 'Afiș / poster' },
  { value: 'email', label: 'Email' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'website', label: 'Website' },
  { value: 'other', label: 'Altul' },
] as const

export type PromotionMedium = (typeof promotionMedia)[number]['value']

export type PromotionLink = {
  id: string
  source: string
  medium: PromotionMedium
  campaign: string
  url: string
}

const promotionPresets = {
  '7': '6daysAgo',
  '30': '29daysAgo',
  '90': '89daysAgo',
} as const

type PromotionPreset = keyof typeof promotionPresets
export type PromotionDateRange = { startDate: string; endDate: string }

export type PromotionCounts = { visits: number; views: number; signups: number }
export type PromotionRow = PromotionCounts & { source: string; medium: string }
export type PromotionSetupIssue =
  | 'property_id'
  | 'service_account'
  | 'api_disabled'
  | 'property_access'
export type PromotionReport =
  | { status: 'setup_required'; issues: PromotionSetupIssue[] }
  | {
      status: 'ready'
      totals: PromotionCounts
      rows: PromotionRow[]
      partial: boolean
      fetchedAt: string
    }

export function normalizePromotionSource(input: unknown) {
  if (typeof input !== 'string') return ''
  return input
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function isPromotionMedium(input: unknown): input is PromotionMedium {
  return promotionMedia.some(({ value }) => value === input)
}

export function buildPromotionURL(
  base: string,
  event: { id: string; slug: string },
  link: Pick<PromotionLink, 'campaign' | 'source' | 'medium'>,
) {
  const url = new URL(`/events/${encodeURIComponent(event.slug)}`, base)
  url.search = new URLSearchParams({
    utm_source: link.source,
    utm_medium: link.medium,
    utm_campaign: link.campaign,
    utm_id: event.id,
  }).toString()
  return url.href
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function getPromotionDateRange(params: URLSearchParams): PromotionDateRange | null {
  const preset = params.get('range') ?? '30'
  if (preset === 'custom') {
    const startDate = params.get('from') ?? ''
    const endDate = params.get('to') ?? ''
    return isCalendarDate(startDate) && isCalendarDate(endDate) && startDate <= endDate
      ? { startDate, endDate }
      : null
  }
  if (!Object.hasOwn(promotionPresets, preset)) return null
  return { startDate: promotionPresets[preset as PromotionPreset], endDate: 'today' }
}

export function promotionRatio(count: number, total: number) {
  return total > 0 ? count / total : null
}

export function sortPromotionRows(rows: PromotionRow[]) {
  return [...rows].sort(
    (a, b) =>
      b.signups - a.signups ||
      b.views - a.views ||
      a.source.localeCompare(b.source, 'ro') ||
      a.medium.localeCompare(b.medium, 'ro'),
  )
}
