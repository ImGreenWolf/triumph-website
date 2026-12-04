import type { Widget } from 'payload'

import { WIDGET_SLUGS } from './constants'

const WIDGETS_PATH = '@/components/Dashboard/Widgets/'

const dashboardWidgets: Widget[] = [
  {
    Component: `${WIDGETS_PATH}ClubPulseWidget`,
    label:     'Pulsul clubului',
    minWidth:  'large',
    slug:      WIDGET_SLUGS.clubPulse,
  },
  {
    Component: `${WIDGETS_PATH}ActionCenterWidget`,
    label:     'Necesită atenție',
    minWidth:  'small',
    slug:      WIDGET_SLUGS.actionCenter,
  },
  {
    Component: `${WIDGETS_PATH}AttendanceTrendWidget`,
    label:     'Evoluția prezenței',
    minWidth:  'medium',
    slug:      WIDGET_SLUGS.attendanceTrend,
  },
  {
    Component: `${WIDGETS_PATH}MembersAtRiskWidget`,
    label:     'Membri în risc',
    minWidth:  'small',
    slug:      WIDGET_SLUGS.membersAtRisk,
  },
  {
    Component: `${WIDGETS_PATH}MembershipCompositionWidget`,
    label:     'Componența clubului',
    minWidth:  'small',
    slug:      WIDGET_SLUGS.membershipComposition,
  },
  {
    Component: `${WIDGETS_PATH}MeetingsWidget`,
    label:     'Întâlniri',
    minWidth:  'small',
    slug:      WIDGET_SLUGS.meetings,
  },
  {
    Component: `${WIDGETS_PATH}DuesOverviewWidget`,
    label:     'Cotizații',
    minWidth:  'medium',
    slug:      WIDGET_SLUGS.duesOverview,
  },
  {
    Component: `${WIDGETS_PATH}DebtorsWidget`,
    label:     'Restanțieri',
    minWidth:  'small',
    slug:      WIDGET_SLUGS.debtors,
  },
  {
    Component: `${WIDGETS_PATH}EventFinanceWidget`,
    label:     'Fonduri strânse',
    minWidth:  'small',
    slug:      WIDGET_SLUGS.eventFinance,
  },
  {
    Component: `${WIDGETS_PATH}EventsOverviewWidget`,
    label:     'Evenimente',
    minWidth:  'medium',
    slug:      WIDGET_SLUGS.eventsOverview,
  },
  {
    Component: `${WIDGETS_PATH}GalleryWidget`,
    label:     'Galerie',
    minWidth:  'small',
    slug:      WIDGET_SLUGS.gallery,
  },
  {
    Component: `${WIDGETS_PATH}RecruitmentFunnelWidget`,
    label:     'Recrutare',
    minWidth:  'medium',
    slug:      WIDGET_SLUGS.recruitmentFunnel,
  },
  {
    Component: `${WIDGETS_PATH}AspirersProgressWidget`,
    label:     'Aspiranți',
    minWidth:  'small',
    slug:      WIDGET_SLUGS.aspirersProgress,
  },
]

export default dashboardWidgets
