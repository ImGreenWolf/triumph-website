import 'server-only'

import { createPrivateKey } from 'node:crypto'
import { JWT } from 'google-auth-library'
import { unstable_cache } from 'next/cache'
import type { Event } from '@/payload-types'
import {
  sortPromotionRows,
  type PromotionCounts,
  type PromotionDateRange,
  type PromotionReport,
  type PromotionRow,
  type PromotionSetupIssue,
} from '@/utilities/eventPromotion'
import { getServerSideURL } from '@/utilities/getURL'

type ReportEvent = Pick<Event, 'id' | 'slug'>
type GAValue = { value?: string }
type GARow = { dimensionValues?: GAValue[]; metricValues?: GAValue[] }
type GAReport = {
  rows?: GARow[]
  rowCount?: number
  metadata?: {
    dataLossFromOtherRow?: boolean
    subjectToThresholding?: boolean
    samplingMetadatas?: unknown[]
  }
}

function isExact(fieldName: string, value: string) {
  return { filter: { fieldName, stringFilter: { matchType: 'EXACT', caseSensitive: true, value } } }
}

function eventPaths(slug: string) {
  return [
    ...new Set(
      [slug, encodeURIComponent(slug)].flatMap((value) => {
        const path = `/events/${value}`
        return [path, `${path}/`, `${path}/signup`, `${path}/signup/`]
      }),
    ),
  ]
}

function buildPromotionReports(event: ReportEvent, host: string, dateRange: PromotionDateRange) {
  const commonFilters = [
    isExact('hostName', host),
    {
      filter: {
        fieldName: 'pagePath',
        inListFilter: { values: eventPaths(event.slug), caseSensitive: true },
      },
    },
  ]
  const report = (kind: 'traffic' | 'signups', campaign: boolean) => ({
    dateRanges: [dateRange],
    metrics:
      kind === 'traffic'
        ? [{ name: 'screenPageViews' }, { name: 'sessions' }]
        : [{ name: 'eventCount' }],
    dimensionFilter: {
      andGroup: {
        expressions: [
          ...commonFilters,
          ...(kind === 'signups' ? [isExact('eventName', 'event_signup')] : []),
          ...(campaign ? [isExact('sessionManualCampaignId', event.id)] : []),
        ],
      },
    },
    ...(campaign
      ? {
          dimensions: [{ name: 'sessionManualSource' }, { name: 'sessionManualMedium' }],
          limit: '10000',
        }
      : {}),
  })

  return [
    report('traffic', false),
    report('signups', false),
    report('traffic', true),
    report('signups', true),
  ]
}

function metric(row: GARow | undefined, index: number) {
  if (!row) return 0
  const value = row.metricValues?.[index]?.value
  if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error('Invalid GA4 event promotion metric')
  }
  return Number(value)
}

function isPartial(report: GAReport) {
  return Boolean(
    report.metadata?.dataLossFromOtherRow ||
    report.metadata?.subjectToThresholding ||
    report.metadata?.samplingMetadatas?.length ||
    (report.rowCount ?? 0) > (report.rows?.length ?? 0),
  )
}

function summarizePromotionReports(
  reports: GAReport[],
): Extract<PromotionReport, { status: 'ready' }> {
  if (reports.length !== 4) throw new Error('Incomplete GA4 event promotion report')
  const [allViews, allSignups, campaignViews, campaignSignups] = reports
  const totals: PromotionCounts = {
    views: metric(allViews.rows?.[0], 0),
    visits: metric(allViews.rows?.[0], 1),
    signups: metric(allSignups.rows?.[0], 0),
  }
  const rows = new Map<string, PromotionRow>()
  function getRow(row: GARow) {
    const source = row.dimensionValues?.[0]?.value || '(not set)'
    const medium = row.dimensionValues?.[1]?.value || '(not set)'
    const key = JSON.stringify([source, medium])
    const existing = rows.get(key)
    if (existing) return existing
    const value = { source, medium, views: 0, visits: 0, signups: 0 }
    rows.set(key, value)
    return value
  }
  for (const row of campaignViews.rows ?? []) {
    const current = getRow(row)
    current.views += metric(row, 0)
    current.visits += metric(row, 1)
  }
  for (const row of campaignSignups.rows ?? []) {
    getRow(row).signups += metric(row, 0)
  }
  return {
    status: 'ready',
    totals,
    rows: sortPromotionRows([...rows.values()]),
    partial: reports.some(isPartial),
    fetchedAt: new Date().toISOString(),
  }
}

function readServiceAccount() {
  const json = process.env.GA4_SERVICE_ACCOUNT_JSON?.trim()
  if (!json) return null
  try {
    const credentials = JSON.parse(json)
    if (
      credentials?.type !== 'service_account' ||
      typeof credentials.client_email !== 'string' ||
      !credentials.client_email.trim() ||
      typeof credentials.private_key !== 'string' ||
      createPrivateKey(credentials.private_key).asymmetricKeyType !== 'rsa'
    ) {
      return null
    }
    return {
      email: credentials.client_email,
      key: credentials.private_key,
      keyId:
        typeof credentials.private_key_id === 'string' ? credentials.private_key_id : undefined,
    }
  } catch {
    return null
  }
}

const readReport = unstable_cache(
  async (propertyId: string, event: ReportEvent, host: string, range: PromotionDateRange) => {
    const credentials = readServiceAccount()
    if (!credentials) throw new Error('GA4 service account became unavailable')
    const client = new JWT({
      ...credentials,
      scopes: ['https://www.googleapis.com/auth/analytics.readonly'],
    })
    const response = await client.request<{ reports?: GAReport[] }>({
      url: `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:batchRunReports`,
      method: 'POST',
      data: { requests: buildPromotionReports(event, host, range) },
      timeout: 10_000,
      retry: false,
    })
    return summarizePromotionReports(response.data.reports ?? [])
  },
  ['event-promotion-ga4-v1'],
  { revalidate: 300 },
)

function getAnalyticsSetupIssue(error: unknown): PromotionSetupIssue | undefined {
  const response = (
    error as {
      response?: {
        status?: number
        data?: { error?: { status?: string; message?: string; details?: { reason?: string }[] } }
      }
    } | null
  )?.response
  if (response?.status !== 403) return
  const upstream = response.data?.error
  if (
    Array.isArray(upstream?.details) &&
    upstream.details.some((detail) => detail?.reason === 'SERVICE_DISABLED')
  ) {
    return 'api_disabled'
  }
  if (
    upstream?.status === 'PERMISSION_DENIED' &&
    /does not have sufficient permissions for this property/i.test(upstream.message ?? '')
  ) {
    return 'property_access'
  }
}

/** Call after authenticating the current event manager. */
export async function getPromotionReport(
  event: ReportEvent,
  range: PromotionDateRange,
): Promise<PromotionReport> {
  const propertyId = process.env.GA4_PROPERTY_ID?.trim() || ''
  const issues: PromotionSetupIssue[] = []
  if (!/^\d+$/.test(propertyId)) issues.push('property_id')
  if (!readServiceAccount()) issues.push('service_account')
  if (issues.length) return { status: 'setup_required', issues }
  const host = new URL(getServerSideURL()).hostname
  try {
    return await readReport(propertyId, { id: event.id, slug: event.slug }, host, range)
  } catch (error) {
    const issue = getAnalyticsSetupIssue(error)
    if (issue) return { status: 'setup_required', issues: [issue] }
    throw error
  }
}
