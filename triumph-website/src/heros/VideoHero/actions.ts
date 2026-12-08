import type { Event, Page } from '@/payload-types'

import {
  EVENTS_ROUTE,
  HERO_FOCUS,
  type HeroFocus,
  LINK_TYPE_CUSTOM,
  NEXT_EVENT_CTA,
  OUTLINE,
} from './constants'
import type { HeroLink } from './HeroActions'

/** The fields of an event that the hero's chip and button need. */
export type ChipEvent = Pick<Event, 'days' | 'name' | 'slug'>

export type HeroActionsPlan = {
  primary: HeroLink | null
  secondary: HeroLink | null
}

export function getEventHref(event: Pick<Event, 'slug'>) {

  return `${EVENTS_ROUTE}/${event.slug}`
}

/**
 * Picks the primary button and the secondary link. The editor's solid link is the
 * "join" action; with the next-event goal it steps down to secondary and the event
 * page takes the primary slot. Without an upcoming event the join goal applies.
 */
export function planActions(
  links: Page['hero']['links'],
  focus: HeroFocus | null | undefined,
  nextEvent: ChipEvent | null,
): HeroActionsPlan {

  const editorLinks = (links ?? []).slice(0, 2).map(({ link }) => link as HeroLink)
  const solid       = editorLinks.find((link) => link.appearance !== OUTLINE) ?? editorLinks[0] ?? null
  const other       = editorLinks.find((link) => link !== solid) ?? null

  if (focus === HERO_FOCUS.nextEvent && nextEvent)
    return {
      primary:   { label: NEXT_EVENT_CTA, type: LINK_TYPE_CUSTOM, url: getEventHref(nextEvent) },
      secondary: solid,
    }
  return { primary: solid, secondary: other }
}
