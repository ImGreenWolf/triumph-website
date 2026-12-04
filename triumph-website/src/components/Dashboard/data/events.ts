import 'server-only'

import { cache } from 'react'
import type { Payload } from 'payload'

import type { Event, EventClosing } from '@/payload-types'
import { getEventEndDate, getEventStartDate } from '@/utilities/eventDisplay'
import { projectSummary } from '@/utilities/projectQueries'
import { getRotaryYearRange, getRotaryYearStart } from '@/utilities/rotaryYear'

import { COLLECTIONS, DAY_MS, THRESHOLDS } from '../constants'
import { getRelationId } from '../Widgets/widgetUtils'

type ProjectMetrics = Awaited<ReturnType<typeof projectSummary>>['metrics']

export type EventAnalytics = {
  closedTotal: number | null
  daysUntil: number
  discrepancy: number
  endDate: Date | null
  event: Event
  isPast: boolean
  metrics: ProjectMetrics
  startDate: Date | null
}

const MAX_DOCS = 1000

/** Events of the current rotary year, plus anything already scheduled after it. */
export const getEventAnalytics = cache(async (payload: Payload): Promise<EventAnalytics[]> => {

  const now   = new Date()
  const range = getRotaryYearRange(getRotaryYearStart(now))
  const [eventsDocs, closingsDocs] = await Promise.all([
    payload.find({
      collection: COLLECTIONS.events,
      depth:      0,
      draft:      false,
      limit:      MAX_DOCS,
      pagination: false,
    }),
    payload.find({
      collection: COLLECTIONS.eventClosings,
      depth:      0,
      limit:      MAX_DOCS * 10,
      pagination: false,
      select:     { difference: true, event: true, totalCollected: true },
    }),
  ])
  const closingsByEvent = new Map<string, { difference: number; total: number }>()

  ;(closingsDocs.docs as EventClosing[]).forEach((closing) => {
    const eventId = getRelationId(closing.event)
    const entry   = closingsByEvent.get(eventId) ?? { difference: 0, total: 0 }

    entry.total      += closing.totalCollected ?? 0
    entry.difference += closing.difference ?? 0
    closingsByEvent.set(eventId, entry)
  })

  const events = (eventsDocs.docs as Event[]).filter((event) => {
    const start = getEventStartDate(event)

    return Boolean(start && start >= range.start)
  })

  const analytics = await Promise.all(
    events.map(async (event) => {
      const startDate = getEventStartDate(event)
      const endDate   = getEventEndDate(event)
      const closing   = closingsByEvent.get(event.id)
      const { metrics } = await projectSummary(payload, event)

      return {
        closedTotal: closing ? closing.total : null,
        daysUntil:   startDate ? Math.ceil((startDate.getTime() - now.getTime()) / DAY_MS) : 0,
        discrepancy: closing?.difference ?? 0,
        endDate,
        event,
        isPast:      endDate ? endDate.getTime() < now.getTime() : false,
        metrics,
        startDate,
      }
    }),
  )

  return analytics.sort(
    (left, right) => (left.startDate?.getTime() ?? 0) - (right.startDate?.getTime() ?? 0),
  )
})

/** Funds an event brought in: the counted closing when one exists, the registered donations otherwise. */
export function getEventFunds(item: EventAnalytics) {
  return item.closedTotal ?? item.metrics.totalCollected
}

export function isEventSoon(item: EventAnalytics, days: number = THRESHOLDS.eventSoonDays) {
  return !item.isPast && item.daysUntil <= days
}
