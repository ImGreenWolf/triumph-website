import { getPayload } from 'payload'
import payloadConfig from '@payload-config'
import { getPromotionReport } from '@/lib/ga4/promotionReport'
import { getPromotionDateRange } from '@/utilities/eventPromotion'
import { authenticateEventRequest } from '@/utilities/eventRequest'

const headers = { 'Cache-Control': 'private, no-store' }

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const payload = await getPayload({ config: payloadConfig })
  const auth = await authenticateEventRequest(request, payload, params.get('eventId') ?? '', true)
  if ('response' in auth) return auth.response

  const range = getPromotionDateRange(params)
  if (!range)
    return Response.json({ message: 'Alege o perioadă validă.' }, { headers, status: 400 })
  if (!auth.event.slug) {
    return Response.json(
      { message: 'Evenimentul are nevoie de un URL public.' },
      { headers, status: 409 },
    )
  }
  try {
    const report = await getPromotionReport(auth.event, range)
    return Response.json(report, { headers })
  } catch {
    return Response.json(
      { message: 'Datele din Google Analytics sunt temporar indisponibile.' },
      { headers, status: 502 },
    )
  }
}
