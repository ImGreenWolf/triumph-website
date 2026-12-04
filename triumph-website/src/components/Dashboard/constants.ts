import type { CollectionSlug } from 'payload'

import type { BoardRole } from '@/utilities/membersAccess'

export const WIDGET_SLUGS = {
  actionCenter:          'action-center',
  aspirersProgress:      'aspirers-progress',
  attendanceTrend:       'attendance-trend',
  clubPulse:             'club-pulse',
  debtors:               'debtors',
  duesOverview:          'dues-overview',
  eventFinance:          'event-finance',
  eventsOverview:        'events-overview',
  gallery:               'gallery',
  meetings:              'meetings',
  membersAtRisk:         'members-at-risk',
  membershipComposition: 'membership-composition',
  recruitmentFunnel:     'recruitment-funnel',
} as const

export type WidgetSlug = (typeof WIDGET_SLUGS)[keyof typeof WIDGET_SLUGS]

export const COLLECTIONS = {
  absenceMotivations: 'absence-motivations',
  applications:       'applications',
  attendance:         'attendance',
  commissions:        'comissions',
  eventClosings:      'event-closings',
  eventRegistrations: 'event-registrations',
  events:             'events',
  galleryPhotos:      'gallery-photos',
  meetings:           'meetings',
  payments:           'payments',
  users:              'users',
} as const satisfies Record<string, CollectionSlug>

/** Payload preference (per user) holding the dismissed "needs attention" items. */
export const DISMISSED_ACTIONS_PREFERENCE = 'dashboard-dismissed-actions'

export const PREFERENCES_COLLECTION = 'payload-preferences'

export const GLOBALS = {
  aspirementConfig: 'aspirementConfig',
} as const

export const FIELDS = {
  applicationStatus: 'reviewProcess.status',
  commissionNumber:  'commissionNumber',
  createdAt:         'createdAt',
  id:                'id',
  joinedAt:          'joinedAt',
  meetingDate:       'meetingDate',
  role:              'role',
  status:            'status',
} as const

export const QUERY_OPERATORS = {
  equals: 'equals',
  in:     'in',
} as const

export const ADMIN_ROOT        = '/admin'
export const MEMBERS_CHECK_IN  = '/members/check-in'
export const PATH_SEPARATOR    = '/'
export const CREATE_SEGMENT    = 'create'
export const COLLECTIONS_ROOT  = 'collections'
export const LIST_SEPARATOR    = ', '
export const RATIO_SEPARATOR   = ' / '
export const META_SEPARATOR    = ' · '
export const EMPTY_PLACEHOLDER = '—'
export const IN_SEPARATOR      = ','

export const ATTENDANCE_STATUS = {
  absent:    'absent',
  late:      'late',
  motivated: 'motivated',
  present:   'present',
} as const

export const MOTIVATION_STATUS = {
  accepted: 'accepted',
  pending:  'pending',
  rejected: 'rejected',
} as const

export const GALLERY_STATUS = {
  approved: 'approved',
  pending:  'pending',
  rejected: 'rejected',
} as const

export const REGISTRATION_STATUS = {
  absent:     'absent',
  cancelled:  'cancelled',
  present:    'present',
  registered: 'registered',
} as const

export const APPLICATION_STATUS = {
  absent:               'absent',
  coordinatorReview:    'coordonator-review',
  interview:            'interview',
  interviewPassed:      'interview-passed',
  interviewRejected:    'interview-rejected',
  interviewWithdrawn:   'interview-withdrawn',
  interviewed:          'interviewed',
  submissionRejected:   'submission-rejected',
  submissionWaitlisted: 'submission-waitlisted',
  submitted:            'submitted',
} as const

export const MEMBER_ROLE = {
  active:  'active',
  aspirer: 'aspirer',
  passive: 'passive',
} as const

export const BOARD_ROLE_LABELS: Record<BoardRole, string> = {
  'hr-director':    'Director HR',
  'past-president': 'Past President',
  'pr-director':    'Director PR',
  'vice-president': 'Vicepreședinte',
  president:        'Președinte',
  secretary:        'Secretar',
  treasurer:        'Trezorier',
}

/** Thresholds behind the "needs attention" rules and the risk ranking. */
export const THRESHOLDS = {
  birthdayWindowDays:    7,
  consecutiveAbsences:   3,
  criticalOverdueMonths: 3,
  eventLowFillPercent:   50,
  eventSoonDays:         14,
  meetingSoonDays:       7,
  riskAttendancePercent: 60,
  trendWindowMeetings:   4,
  upcomingEventsDays:    30,
} as const

export const LIST_LIMITS = {
  ranking: 6,
  table:                5,
} as const

export const DAY_MS = 24 * 60 * 60 * 1000

type WhereFilter = Record<string, Partial<Record<keyof typeof QUERY_OPERATORS, string>>>

export function adminCollectionPath(collection: CollectionSlug, documentId?: string) {

  const segments = [ADMIN_ROOT, COLLECTIONS_ROOT, collection]

  if (documentId)
    segments.push(documentId)
  return segments.join(PATH_SEPARATOR)
}

export function adminCreatePath(collection: CollectionSlug) {
  return [ADMIN_ROOT, COLLECTIONS_ROOT, collection, CREATE_SEGMENT].join(PATH_SEPARATOR)
}

/** A list URL pre-filtered the way Payload's list view reads `where[field][operator]=value`. */
export function adminFilteredListPath(collection: CollectionSlug, where: WhereFilter) {

  const params = new URLSearchParams()

  Object.entries(where).forEach(([field, operators]) => {
    Object.entries(operators).forEach(([operator, value]) => {
      if (value !== undefined)
        params.append(`where[${field}][${operator}]`, value)
    })
  })
  return `${adminCollectionPath(collection)}?${params.toString()}`
}
