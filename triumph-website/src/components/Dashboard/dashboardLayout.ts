import type { PayloadRequest, WidgetInstance, WidgetWidth } from 'payload'

import { isBoardMember, type BoardRole } from '@/utilities/membersAccess'

import { WIDGET_SLUGS, type WidgetSlug } from './constants'

type LayoutEntry = [WidgetSlug, WidgetWidth]

/** Every board member starts with the club pulse and the list of things that need action. */
const SHARED_CORE: LayoutEntry[] = [[WIDGET_SLUGS.clubPulse, 'full']]

const PRESIDENT_LAYOUT: LayoutEntry[] = [
  [WIDGET_SLUGS.actionCenter, 'small'],
  [WIDGET_SLUGS.attendanceTrend, 'large'],
  [WIDGET_SLUGS.duesOverview, 'large'],
  [WIDGET_SLUGS.membersAtRisk, 'small'],
  [WIDGET_SLUGS.eventsOverview, 'large'],
  [WIDGET_SLUGS.eventFinance, 'small'],
  [WIDGET_SLUGS.recruitmentFunnel, 'large'],
  [WIDGET_SLUGS.membershipComposition, 'small'],
]

/** Widgets after the shared core, per role; rows add up to the full width. */
const ROLE_LAYOUTS: Record<BoardRole, LayoutEntry[]> = {
  'hr-director': [
    [WIDGET_SLUGS.actionCenter, 'small'],
    [WIDGET_SLUGS.recruitmentFunnel, 'large'],
    [WIDGET_SLUGS.aspirersProgress, 'medium'],
    [WIDGET_SLUGS.membersAtRisk, 'medium'],
    [WIDGET_SLUGS.attendanceTrend, 'large'],
    [WIDGET_SLUGS.membershipComposition, 'small'],
  ],
  'past-president': PRESIDENT_LAYOUT,
  'pr-director':    [
    [WIDGET_SLUGS.actionCenter, 'small'],
    [WIDGET_SLUGS.eventsOverview, 'large'],
    [WIDGET_SLUGS.gallery, 'medium'],
    [WIDGET_SLUGS.eventFinance, 'medium'],
  ],
  'vice-president': PRESIDENT_LAYOUT,
  president:        PRESIDENT_LAYOUT,
  secretary:        [
    [WIDGET_SLUGS.actionCenter, 'small'],
    [WIDGET_SLUGS.attendanceTrend, 'large'],
    [WIDGET_SLUGS.meetings, 'medium'],
    [WIDGET_SLUGS.membersAtRisk, 'medium'],
    [WIDGET_SLUGS.eventsOverview, 'large'],
    [WIDGET_SLUGS.membershipComposition, 'small'],
  ],
  treasurer:        [
    [WIDGET_SLUGS.actionCenter, 'small'],
    [WIDGET_SLUGS.duesOverview, 'large'],
    [WIDGET_SLUGS.debtors, 'medium'],
    [WIDGET_SLUGS.eventFinance, 'medium'],
  ],
}

export default async function dashboardLayout({
  req,
}: {
  req: PayloadRequest
}): Promise<Array<WidgetInstance>> {

  const role = req.user?.role

  if (!role || !isBoardMember({ role }))
    return []

  // Each widget's generated type narrows its allowed widths; minWidth in the registry enforces the same.
  return [...SHARED_CORE, ...ROLE_LAYOUTS[role as BoardRole]].map(([widgetSlug, width]) => ({
    widgetSlug,
    width,
  })) as WidgetInstance[]
}
