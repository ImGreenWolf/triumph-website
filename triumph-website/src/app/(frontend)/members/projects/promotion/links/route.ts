import { getPayload, type Payload, type Where } from 'payload'
import payloadConfig from '@payload-config'
import type { Event, EventPromotionLink } from '@/payload-types'
import {
  buildPromotionURL,
  isPromotionMedium,
  normalizePromotionSource,
} from '@/utilities/eventPromotion'
import { authenticateEventRequest } from '@/utilities/eventRequest'
import { getServerSideURL } from '@/utilities/getURL'

const headers = { 'Cache-Control': 'private, no-store' }

function serializeLink(event: Event, { id, campaign, source, medium }: EventPromotionLink) {
  return {
    id,
    campaign,
    source,
    medium,
    url: buildPromotionURL(getServerSideURL(), event, { campaign, source, medium }),
  }
}

export async function GET(request: Request) {
  const payload = await getPayload({ config: payloadConfig })
  const eventId = new URL(request.url).searchParams.get('eventId') ?? ''
  const auth = await authenticateEventRequest(request, payload, eventId, true)
  if ('response' in auth) return auth.response
  const { event } = auth
  try {
    const result = await payload.find({
      collection: 'event-promotion-links',
      depth: 0,
      limit: 0,
      overrideAccess: true,
      pagination: false,
      sort: '-createdAt',
      where: { event: { equals: event.id } },
    })
    return Response.json(
      { links: result.docs.map((link) => serializeLink(event, link)) },
      { headers },
    )
  } catch {
    return Response.json(
      { message: 'Linkurile nu au putut fi încărcate.' },
      { headers, status: 500 },
    )
  }
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return Response.json({ message: 'Datele trimise nu sunt valide.' }, { headers, status: 400 })
  }
  const input = body as Record<string, unknown>
  const payload = await getPayload({ config: payloadConfig })
  const auth = await authenticateEventRequest(
    request,
    payload,
    typeof input.eventId === 'string' ? input.eventId : '',
    true,
  )
  if ('response' in auth) return auth.response
  const { event } = auth
  const source = normalizePromotionSource(input.source)
  const medium = input.medium
  if (!isPromotionMedium(medium) || !source || source.length > 80) {
    return Response.json(
      {
        message:
          'Alege mediul și introdu o sursă de cel mult 80 de caractere, cu litere sau cifre.',
      },
      { headers, status: 400 },
    )
  }
  if (!event.slug) {
    return Response.json(
      { message: 'Evenimentul are nevoie de un URL public.' },
      { headers, status: 409 },
    )
  }

  const where: Where = {
    event: { equals: event.id },
    source: { equals: source },
    medium: { equals: medium },
  }
  try {
    const existing = await findLink(payload, where)
    if (existing) return Response.json({ link: serializeLink(event, existing) }, { headers })

    try {
      const link = await payload.create({
        collection: 'event-promotion-links',
        depth: 0,
        overrideAccess: true,
        data: { event: event.id, source, medium, campaign: event.name },
      })
      return Response.json({ link: serializeLink(event, link) }, { headers, status: 201 })
    } catch (error) {
      // Another manager's create may have won the unique index race.
      const link = await findLink(payload, where)
      if (!link) throw error
      return Response.json({ link: serializeLink(event, link) }, { headers })
    }
  } catch {
    return Response.json({ message: 'Linkul nu a putut fi salvat.' }, { headers, status: 500 })
  }
}

async function findLink(payload: Payload, where: Where) {
  const result = await payload.find({
    collection: 'event-promotion-links',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where,
  })
  return result.docs[0]
}
