import { withPublicEventCounts } from '@/utilities/publicEventStats'
import type { Event } from '@/payload-types'
import {
  getEventEndDate,
  getEventLocation,
  getEventStartDate,
  isEventCompleted,
} from '@/utilities/eventDisplay'
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

export const EVENTS_PER_PAGE = 12

const getPublicEvents = unstable_cache(
  async () => {
    const payload = await getPayload({ config: configPromise })
    const result = await payload.find({
      collection: 'events',
      depth: 1,
      draft: false,
      limit: 0,
      overrideAccess: false,
      pagination: false,
      select: {
        cause: true,
        days: true,
        heroImage: true,
        location: true,
        meta: true,
        name: true,
        slug: true,
      },
    })

    return (await withPublicEventCounts(result.docs as Event[])).map(toDisplayEvent)
  },
  ['events-archive'],
  { revalidate: 60, tags: ['events-archive'] },
)

export async function queryEventsPage(page = 1) {
  const allEvents = await getPublicEvents()
  const upcomingEvents = allEvents.filter((event) => !isEventCompleted(event)).sort(sortUpcomingEvents)
  const completedEvents = allEvents.filter((event) => isEventCompleted(event)).sort(sortCompletedEvents)
  const totalPages = Math.ceil(upcomingEvents.length / EVENTS_PER_PAGE)
  const offset = (page - 1) * EVENTS_PER_PAGE

  return {
    completedEvents,
    events: upcomingEvents.slice(offset, offset + EVENTS_PER_PAGE),
    page,
    totalDocs: upcomingEvents.length,
    totalPages,
  }
}

/** The soonest public event that has not finished yet, or null when none is scheduled. */
export async function getNextPublicEvent() {

  const allEvents = await getPublicEvents()
  const upcoming  = allEvents.filter((event) => !isEventCompleted(event)).sort(sortUpcomingEvents)

  return upcoming[0] ?? null
}

function toDisplayEvent(event: Event) {
  const location = getEventLocation(event.location)

  return {
    ...event,
    location: location
      ? {
          formattedAddress: location.formattedAddress,
          name: location.name,
        }
      : null,
    registrations: event.registrations
      ? {
          totalDocs: event.registrations.totalDocs,
        }
      : undefined,
  }
}

function sortUpcomingEvents(firstEvent: Event, secondEvent: Event) {
  return getTimestamp(getEventStartDate(firstEvent), Number.POSITIVE_INFINITY) -
    getTimestamp(getEventStartDate(secondEvent), Number.POSITIVE_INFINITY)
}

function sortCompletedEvents(firstEvent: Event, secondEvent: Event) {
  return getTimestamp(getEventEndDate(secondEvent), 0) - getTimestamp(getEventEndDate(firstEvent), 0)
}

function getTimestamp(date: Date | null, fallback: number) {
  return date?.getTime() ?? fallback
}
