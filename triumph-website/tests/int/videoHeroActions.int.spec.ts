import { describe, expect, it } from 'vitest'

import type { Page } from '@/payload-types'

import { getEventHref, planActions } from '@/heros/VideoHero/actions'
import { EVENTS_ROUTE, HERO_FOCUS, NEXT_EVENT_CTA } from '@/heros/VideoHero/constants'

const OUTLINE_APPEARANCE = 'outline'
const SOLID_APPEARANCE   = 'default'
const EVENTS_LABEL       = 'Evenimentele Noastre'
const JOIN_LABEL         = 'Înscrie-te'
const JOIN_URL           = '/aspirement'
const EVENT_SLUG         = 'gala'

const links: Page['hero']['links'] = [
  { id: 'a', link: { appearance: OUTLINE_APPEARANCE, label: EVENTS_LABEL, url: EVENTS_ROUTE } },
  { id: 'b', link: { appearance: SOLID_APPEARANCE, label: JOIN_LABEL, url: JOIN_URL } },
]

const nextEvent = { days: [], name: 'Gala', slug: EVENT_SLUG }

describe('video hero actions', () => {

  it('makes the solid link primary for the join goal, whatever its position', () => {

    const plan = planActions(links, HERO_FOCUS.join, nextEvent)

    expect(plan.primary?.label).toBe(JOIN_LABEL)
    expect(plan.secondary?.label).toBe(EVENTS_LABEL)
  })

  it('promotes the next event and steps the join link down to secondary', () => {

    const plan = planActions(links, HERO_FOCUS.nextEvent, nextEvent)

    expect(plan.primary).toMatchObject({ label: NEXT_EVENT_CTA, url: getEventHref(nextEvent) })
    expect(plan.secondary?.label).toBe(JOIN_LABEL)
  })

  it('falls back to the join goal when no event is upcoming', () => {

    const plan = planActions(links, HERO_FOCUS.nextEvent, null)

    expect(plan.primary?.label).toBe(JOIN_LABEL)
  })

  it('handles pages without links', () => {

    expect(planActions(null, HERO_FOCUS.join, null)).toEqual({ primary: null, secondary: null })
  })
})
