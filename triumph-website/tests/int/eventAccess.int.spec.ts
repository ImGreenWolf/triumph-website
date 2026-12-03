import { generateKeyPairSync } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ProjectManagerPage from '@/app/(frontend)/members/projects/page'
import {
  GET as getPromotionLinks,
  POST as createPromotionLink,
} from '@/app/(frontend)/members/projects/promotion/links/route'
import { GET as getPromotionReport } from '@/app/(frontend)/members/projects/promotion/report/route'

import {
  canCheckInEvent,
  canManageEvent,
  getEventAccessLevel,
  type EventAccessSource,
  type EventAccessUser,
} from '@/utilities/eventAccess'

const { auth, find, findByID, create, gaRequest } = vi.hoisted(() => ({
  auth: vi.fn(),
  find: vi.fn(),
  findByID: vi.fn(),
  create: vi.fn(),
  gaRequest: vi.fn(),
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({ auth, find, findByID, create }) }))
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ unstable_cache: (callback: unknown) => callback }))
vi.mock('google-auth-library', () => ({
  JWT: class {
    request = gaRequest
  },
}))
vi.mock('@/utilities/getURL', () => ({ getServerSideURL: () => 'https://interact-triumph.org' }))
vi.mock('@/utilities/payloadAuth', () => ({ getPayloadAuthHeaders: async () => new Headers() }))
vi.mock('@/utilities/memberReads', () => ({
  getMemberReads: () => ({ find: async () => ({ docs: [] }) }),
}))
vi.mock('@/app/(frontend)/members/_components/MemberDataBoundary', () => ({
  MemberDataBoundary: () => null,
}))
vi.mock('@/app/(frontend)/members/projects/ProjectManagerDashboard', () => ({ default: () => null }))
vi.mock('next/navigation', () => ({
  redirect: (href: string) => {
    throw new Error(href)
  },
}))

const event = {
  checkInMembers: ['check-in-member'],
  coordonators: ['coordinator'],
} satisfies EventAccessSource

describe('event access helpers', () => {
  it('gives board members manager and check-in access to every event', () => {
    const user = { id: 'board-member', role: 'president' } satisfies EventAccessUser

    expect(canManageEvent(event, user)).toBe(true)
    expect(canCheckInEvent(event, user)).toBe(true)
    expect(getEventAccessLevel(event, user)).toBe('manager')
  })

  it('gives coordinators manager and check-in access', () => {
    const user = { id: 'coordinator', role: 'active' } satisfies EventAccessUser

    expect(canManageEvent(event, user)).toBe(true)
    expect(canCheckInEvent(event, user)).toBe(true)
    expect(getEventAccessLevel(event, user)).toBe('manager')
  })

  it('gives check-in members check-in access without manager access', () => {
    const user = { id: 'check-in-member', role: 'aspirer' } satisfies EventAccessUser

    expect(canManageEvent(event, user)).toBe(false)
    expect(canCheckInEvent(event, user)).toBe(true)
    expect(getEventAccessLevel(event, user)).toBe('check-in')
  })

  it('rejects unrelated users', () => {
    const user = { id: 'other-member', role: 'active' } satisfies EventAccessUser

    expect(canManageEvent(event, user)).toBe(false)
    expect(canCheckInEvent(event, user)).toBe(false)
    expect(getEventAccessLevel(event, user)).toBe('none')
  })
})

describe('member Projects event list', () => {
  beforeEach(() => {
    auth.mockReset()
    find.mockReset()
  })

  it('reads the current list for a board member on every request', async () => {
    const user = { id: 'board-member', role: 'president', name: 'Board member' }
    auth.mockResolvedValue({ user })
    find.mockResolvedValueOnce({ docs: [] }).mockResolvedValueOnce({
      docs: [{ id: 'new-event', name: 'New event', slug: 'new-event', days: [] }],
    })

    expect(await (await ProjectManagerPage()).props.children()).toMatchObject({
      props: { events: [] },
    })
    expect(await (await ProjectManagerPage()).props.children()).toMatchObject({
      props: { events: [{ id: 'new-event', accessLevel: 'manager' }] },
    })
    expect(find).toHaveBeenCalledTimes(2)
    expect(find).toHaveBeenLastCalledWith(
      expect.objectContaining({ collection: 'events', user, where: undefined }),
    )
  })

  it('queries only assigned events for other members', async () => {
    const user = { id: 'check-in-member', role: 'active' }
    auth.mockResolvedValue({ user })
    find.mockResolvedValue({ docs: [] })

    await (await ProjectManagerPage()).props.children()

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'events',
        user,
        where: {
          or: [
            { coordonators: { contains: user.id } },
            { checkInMembers: { contains: user.id } },
          ],
        },
      }),
    )
  })

  it('requires a signed-in user before querying events', async () => {
    auth.mockResolvedValue({ user: null })
    await expect(ProjectManagerPage()).rejects.toThrow('/members/login')
    expect(find).not.toHaveBeenCalled()
  })
})

describe('event promotion routes', () => {
  const project = { ...event, id: 'event-1', name: 'Seară & Film', slug: 'seară-film' }
  const savedLink = {
    id: 'link-1',
    event: project.id,
    campaign: project.name,
    source: 'bio-scoala',
    medium: 'instagram',
  }
  const linkRequest = new Request('https://example.com/promotion/links?eventId=event-1')
  const reportRequest = new Request('https://example.com/promotion/report?eventId=event-1&range=7')
  const serviceAccount = {
    type: 'service_account',
    client_email: 'analytics@example.com',
    private_key: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({
      type: 'pkcs8',
      format: 'pem',
    }),
  }

  function createRequest() {
    return new Request('https://example.com/promotion/links', {
      method: 'POST',
      body: JSON.stringify({ eventId: project.id, source: ' Bio Școală! ', medium: 'instagram' }),
    })
  }

  beforeEach(() => {
    vi.resetAllMocks()
    auth.mockResolvedValue({ user: { id: 'coordinator', role: 'active' } })
    findByID.mockResolvedValue(project)
    vi.stubEnv('GA4_PROPERTY_ID', '123456789')
    vi.stubEnv('GA4_SERVICE_ACCOUNT_JSON', JSON.stringify(serviceAccount))
  })

  afterEach(() => vi.unstubAllEnvs())

  it.each([
    [null, 401],
    [{ id: 'other', role: 'active' }, 403],
    [{ id: 'check-in-member', role: 'active' }, 403],
  ])('restricts all promotion operations for %j', async (user, status) => {
    auth.mockResolvedValue({ user })
    expect((await getPromotionLinks(linkRequest)).status).toBe(status)
    expect((await createPromotionLink(createRequest())).status).toBe(status)
    expect((await getPromotionReport(reportRequest)).status).toBe(status)
    expect(find).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
    expect(gaRequest).not.toHaveBeenCalled()
  })

  it('creates a normalized campaign link and lists only links for this event', async () => {
    find.mockResolvedValueOnce({ docs: [] }).mockResolvedValueOnce({ docs: [savedLink] })
    create.mockResolvedValue(savedLink)

    const response = await createPromotionLink(createRequest())
    expect(response.status).toBe(201)
    const { link } = await response.json()
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'event-promotion-links',
        data: {
          event: project.id,
          campaign: project.name,
          source: 'bio-scoala',
          medium: 'instagram',
        },
      }),
    )
    const url = new URL(link.url)
    expect(url.origin).toBe('https://interact-triumph.org')
    expect(decodeURIComponent(url.pathname)).toBe('/events/seară-film')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      utm_campaign: 'Seară & Film',
      utm_id: 'event-1',
      utm_source: 'bio-scoala',
      utm_medium: 'instagram',
    })
    const list = await getPromotionLinks(linkRequest)
    expect(list.headers.get('Cache-Control')).toBe('private, no-store')
    expect(await list.json()).toEqual({ links: [link] })
    expect(find).toHaveBeenLastCalledWith(
      expect.objectContaining({
        collection: 'event-promotion-links',
        where: { event: { equals: 'event-1' } },
      }),
    )
  })

  it('returns the saved link after a concurrent create wins the unique index race', async () => {
    find.mockResolvedValueOnce({ docs: [] }).mockResolvedValue({ docs: [savedLink] })
    create.mockRejectedValue(new Error('duplicate key'))

    const raced = await createPromotionLink(createRequest())
    const repeated = await createPromotionLink(createRequest())
    expect(raced.status).toBe(200)
    expect(await raced.json()).toEqual(await repeated.json())
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('builds a path-scoped batch and joins session-attributed views and signups', async () => {
    const metrics = (...counts: number[]) => counts.map((count) => ({ value: String(count) }))
    const dimensions = ['bio-scoala', 'instagram'].map((value) => ({ value }))
    gaRequest.mockResolvedValue({
      data: {
        reports: [
          { rows: [{ metricValues: metrics(800, 500) }] },
          { rows: [{ metricValues: metrics(35) }] },
          { rows: [{ dimensionValues: dimensions, metricValues: metrics(200, 125) }] },
          { rows: [{ dimensionValues: dimensions, metricValues: metrics(7) }], rowCount: 2 },
        ],
      },
    })

    const response = await getPromotionReport(reportRequest)
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(await response.json()).toMatchObject({
      status: 'ready',
      totals: { visits: 500, views: 800, signups: 35 },
      rows: [{ source: 'bio-scoala', medium: 'instagram', visits: 125, views: 200, signups: 7 }],
      partial: true,
    })
    const [
      {
        url,
        data: { requests },
      },
    ] = gaRequest.mock.calls[0]
    expect(url).toBe(
      'https://analyticsdata.googleapis.com/v1beta/properties/123456789:batchRunReports',
    )
    for (const request of requests) {
      expect(request.dateRanges).toEqual([{ startDate: '6daysAgo', endDate: 'today' }])
      expect(request.dimensionFilter.andGroup.expressions).toEqual(
        expect.arrayContaining([
          {
            filter: expect.objectContaining({
              fieldName: 'hostName',
              stringFilter: expect.objectContaining({ value: 'interact-triumph.org' }),
            }),
          },
          {
            filter: expect.objectContaining({
              fieldName: 'pagePath',
              inListFilter: expect.objectContaining({
                values: expect.arrayContaining([
                  '/events/sear%C4%83-film',
                  '/events/sear%C4%83-film/signup',
                ]),
              }),
            }),
          },
        ]),
      )
    }
    expect(requests[0].metrics).toEqual([{ name: 'screenPageViews' }, { name: 'sessions' }])
    expect(requests[0].dimensionFilter.andGroup.expressions).toHaveLength(2)
    expect(requests[1].dimensionFilter.andGroup.expressions.at(-1)?.filter).toMatchObject({
      fieldName: 'eventName',
      stringFilter: { value: 'event_signup' },
    })
    for (const report of requests.slice(2)) {
      expect(report.dimensions).toEqual([
        { name: 'sessionManualSource' },
        { name: 'sessionManualMedium' },
      ])
      expect(report.dimensionFilter.andGroup.expressions.at(-1)?.filter).toMatchObject({
        fieldName: 'sessionManualCampaignId',
        stringFilter: { value: 'event-1' },
      })
    }
  })

  it('distinguishes empty GA data, missing setup, and provider errors', async () => {
    gaRequest.mockResolvedValueOnce({ data: { reports: [{}, {}, {}, {}] } })
    const empty = await getPromotionReport(reportRequest)
    expect(await empty.json()).toMatchObject({
      status: 'ready',
      totals: { visits: 0, views: 0, signups: 0 },
      rows: [],
      partial: false,
    })

    gaRequest.mockRejectedValueOnce(new Error('private service error'))
    const failure = await getPromotionReport(reportRequest)
    expect(failure.status).toBe(502)
    expect(await failure.json()).toEqual({
      message: 'Datele din Google Analytics sunt temporar indisponibile.',
    })

    vi.stubEnv('GA4_SERVICE_ACCOUNT_JSON', '')
    const setup = await getPromotionReport(reportRequest)
    expect(await setup.json()).toEqual({ status: 'setup_required', issues: ['service_account'] })
    expect(gaRequest).toHaveBeenCalledTimes(2)
  })

  it('reports the measurement ID and malformed credentials together without calling GA4', async () => {
    vi.stubEnv('GA4_PROPERTY_ID', 'G-MEASUREMENT')
    vi.stubEnv('GA4_SERVICE_ACCOUNT_JSON', 'invalid-account-token')

    const response = await getPromotionReport(reportRequest)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      status: 'setup_required',
      issues: ['property_id', 'service_account'],
    })
    expect(gaRequest).not.toHaveBeenCalled()
  })

  it.each([
    {
      issue: 'api_disabled',
      googleError: { details: [{ reason: 'SERVICE_DISABLED' }] },
    },
    {
      issue: 'property_access',
      googleError: {
        status: 'PERMISSION_DENIED',
        message: 'User does not have sufficient permissions for this property.',
      },
    },
  ])('reports $issue and reads a new report after access becomes available', async ({ issue, googleError }) => {
    gaRequest
      .mockRejectedValueOnce({
        response: { status: 403, data: { error: googleError } },
      })
      .mockResolvedValueOnce({ data: { reports: [{}, {}, {}, {}] } })

    const setup = await getPromotionReport(reportRequest)
    expect(setup.status).toBe(200)
    expect(await setup.json()).toEqual({ status: 'setup_required', issues: [issue] })
    const enabled = await getPromotionReport(reportRequest)
    expect(await enabled.json()).toMatchObject({ status: 'ready' })
  })

  it('rejects a service account with an unreadable private key before calling GA4', async () => {
    vi.stubEnv(
      'GA4_SERVICE_ACCOUNT_JSON',
      JSON.stringify({ ...serviceAccount, private_key: 'not-an-rsa-key' }),
    )
    const response = await getPromotionReport(reportRequest)
    expect(await response.json()).toEqual({ status: 'setup_required', issues: ['service_account'] })
    expect(gaRequest).not.toHaveBeenCalled()
  })

  it('rejects invalid custom calendar dates before contacting GA4', async () => {
    const response = await getPromotionReport(
      new Request(
        'https://example.com/promotion/report?eventId=event-1&range=custom&from=2026-02-29&to=2026-03-01',
      ),
    )
    expect(response.status).toBe(400)
    expect(gaRequest).not.toHaveBeenCalled()
  })
})
