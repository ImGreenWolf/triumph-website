import 'server-only'

import { cache } from 'react'
import type { Payload } from 'payload'

import type { BoardRole } from '@/utilities/membersAccess'

import {
  adminCollectionPath,
  adminCreatePath,
  adminFilteredListPath,
  APPLICATION_STATUS,
  COLLECTIONS,
  DAY_MS,
  FIELDS,
  GALLERY_STATUS,
  IN_SEPARATOR,
  LIST_SEPARATOR,
  MOTIVATION_STATUS,
  QUERY_OPERATORS,
  THRESHOLDS,
} from '../constants'
import { formatNumber } from '../Widgets/widgetUtils'
import { getDuesAnalytics } from './dues'
import { getEventAnalytics, isEventSoon } from './events'
import { getMembershipAnalytics } from './members'
import { getGalleryAnalytics, getMeetingOperations } from './operations'
import { getMemberPresenceStats } from './presence'
import { getRecruitmentAnalytics } from './recruitment'

export type ActionTone = 'critical' | 'warning' | 'info'

export type ActionItem = {
  count: number
  detail?: string
  href: string
  key: string
  label: string
  roles: BoardRole[]
  /** Describes the situation behind the item; a dismissal holds only while it stays the same. */
  signature: string
  tone: ActionTone
}

/** Roles that see every item, whatever it is tagged with. */
const OVERSIGHT_ROLES: BoardRole[] = ['president', 'vice-president', 'past-president']

const PREVIEW_NAMES = 3

const HASH_SEED      = 5381
const HASH_RADIX     = 36
const SIGNATURE_JOIN = '|'

/** A short, stable fingerprint of the records an item is about (order does not matter). */
function signatureOf(values: Array<string | number>) {

  const text = values.map(String).sort().join(SIGNATURE_JOIN)
  let hash   = HASH_SEED

  for (let index = 0; index < text.length; index += 1)
    hash = ((hash << 5) + hash + text.charCodeAt(index)) | 0
  return (hash >>> 0).toString(HASH_RADIX)
}

/** Monday of the current week, so a dismissed weekly reminder comes back the next week. */
function weekKey(date: Date) {

  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7))

  return monday.toDateString()
}

function previewNames(names: string[]) {

  const shown = names.slice(0, PREVIEW_NAMES).join(LIST_SEPARATOR)

  return names.length > PREVIEW_NAMES ? `${shown} +${names.length - PREVIEW_NAMES}` : shown
}

export const getActionItems = cache(async (payload: Payload): Promise<ActionItem[]> => {

  const [meetings, gallery, recruitment, presence, dues, events, membership] = await Promise.all([
    getMeetingOperations(payload),
    getGalleryAnalytics(payload),
    getRecruitmentAnalytics(payload),
    getMemberPresenceStats(payload),
    getDuesAnalytics(payload),
    getEventAnalytics(payload),
    getMembershipAnalytics(payload),
  ])
  const now          = new Date()
  const items: ActionItem[] = []
  const oldestMotivation = meetings.pending[0]

  if (meetings.pending.length > 0)
    items.push({
      count:  meetings.pending.length,
      detail: oldestMotivation ? `cea mai veche: acum ${formatNumber(oldestMotivation.ageDays)} zile` : undefined,
      href:   adminFilteredListPath(COLLECTIONS.absenceMotivations, {
        [FIELDS.status]: { [QUERY_OPERATORS.equals]: MOTIVATION_STATUS.pending },
      }),
      key:    'motivations',
      label:  'Motivări de absență de verificat',
      roles:  ['secretary'],
      signature: signatureOf(meetings.pending.map((motivation) => motivation.id)),
      tone:   oldestMotivation && oldestMotivation.ageDays > THRESHOLDS.meetingSoonDays ? 'critical' : 'warning',
    })

  const meetingSoonLimit = new Date(now.getTime() + THRESHOLDS.meetingSoonDays * DAY_MS)

  if (!meetings.nextMeeting || new Date(meetings.nextMeeting.meetingDate) > meetingSoonLimit)
    items.push({
      count:  0,
      detail: `nicio întâlnire în următoarele ${THRESHOLDS.meetingSoonDays} zile`,
      href:   adminCreatePath(COLLECTIONS.meetings),
      key:    'no-meeting',
      label:  'Programează următoarea întâlnire',
      roles:  ['secretary'],
      signature: signatureOf([weekKey(now)]),
      tone:   'warning',
    })

  const absentStreaks = presence
    .filter((entry) => entry.consecutiveAbsences >= THRESHOLDS.consecutiveAbsences)
    .sort((left, right) => right.consecutiveAbsences - left.consecutiveAbsences)

  if (absentStreaks.length > 0)
    items.push({
      count:  absentStreaks.length,
      detail: previewNames(absentStreaks.map((entry) => entry.name)),
      href:   adminFilteredListPath(COLLECTIONS.users, {
        [FIELDS.id]: { [QUERY_OPERATORS.in]: absentStreaks.map((entry) => entry.memberId).join(IN_SEPARATOR) },
      }),
      key:    'absent-streaks',
      label:  `Membri cu ${THRESHOLDS.consecutiveAbsences}+ absențe nemotivate la rând`,
      roles:  ['secretary', 'hr-director'],
      signature: signatureOf(absentStreaks.map((entry) => entry.memberId)),
      tone:   'critical',
    })

  if (dues.criticalDebtors.length > 0)
    items.push({
      count:  dues.criticalDebtors.length,
      detail: previewNames(dues.criticalDebtors.map((entry) => entry.member.name || entry.memberId)),
      href:   adminFilteredListPath(COLLECTIONS.users, {
        [FIELDS.id]: { [QUERY_OPERATORS.in]: dues.criticalDebtors.map((entry) => entry.memberId).join(IN_SEPARATOR) },
      }),
      key:    'critical-debtors',
      label:  `Membri cu peste ${THRESHOLDS.criticalOverdueMonths} luni de cotizație restante`,
      roles:  ['treasurer'],
      signature: signatureOf(dues.criticalDebtors.map((entry) => entry.memberId)),
      tone:   'critical',
    })

  const formReview = recruitment.pending.formReview + recruitment.pending.coordinatorReview

  if (formReview > 0)
    items.push({
      count:  formReview,
      detail: `${formatNumber(recruitment.pending.formReview)} formulare noi, ${formatNumber(recruitment.pending.coordinatorReview)} la coordonatori`,
      href:   adminFilteredListPath(COLLECTIONS.applications, {
        [FIELDS.applicationStatus]: {
          [QUERY_OPERATORS.in]: [APPLICATION_STATUS.submitted, APPLICATION_STATUS.coordinatorReview].join(IN_SEPARATOR),
        },
      }),
      key:    'applications',
      label:  'Aplicații care așteaptă review',
      roles:  ['hr-director'],
      signature: signatureOf([recruitment.pending.formReview, recruitment.pending.coordinatorReview]),
      tone:   'warning',
    })

  if (recruitment.pending.decision > 0)
    items.push({
      count:  recruitment.pending.decision,
      href:   adminFilteredListPath(COLLECTIONS.applications, {
        [FIELDS.applicationStatus]: { [QUERY_OPERATORS.equals]: APPLICATION_STATUS.interviewed },
      }),
      key:    'decisions',
      label:  'Candidați intervievați fără decizie',
      roles:  ['hr-director'],
      signature: signatureOf([recruitment.pending.decision]),
      tone:   'warning',
    })

  if (gallery.pending.length > 0)
    items.push({
      count:  gallery.pending.length,
      detail: gallery.oldestPendingDays !== null ? `cea mai veche: acum ${formatNumber(gallery.oldestPendingDays)} zile` : undefined,
      href:   adminFilteredListPath(COLLECTIONS.galleryPhotos, {
        [FIELDS.status]: { [QUERY_OPERATORS.equals]: GALLERY_STATUS.pending },
      }),
      key:    'gallery',
      label:  'Poze în galerie de aprobat',
      roles:  ['pr-director'],
      signature: signatureOf(gallery.pending.map((photo) => photo.id)),
      tone:   'info',
    })

  const lowFill = events.filter(
    (item) =>
      isEventSoon(item) &&
      item.metrics.capacity > 0 &&
      item.metrics.occupancy < THRESHOLDS.eventLowFillPercent,
  )

  lowFill.forEach((item) => {
    items.push({
      count:  0,
      detail: `în ${formatNumber(Math.max(0, item.daysUntil))} zile${LIST_SEPARATOR}${formatNumber(item.metrics.activePeople)}/${formatNumber(item.metrics.capacity)} locuri`,
      href:   adminCollectionPath(COLLECTIONS.events, item.event.id),
      key:    `low-fill-${item.event.id}`,
      label:  `${item.event.name}: grad de ocupare ${item.metrics.occupancy}%`,
      roles:  ['pr-director', 'secretary'],
      signature: signatureOf([item.event.id]),
      tone:   'warning',
    })
  })

  const discrepancies = events.filter((item) => Math.abs(item.discrepancy) > 0)

  if (discrepancies.length > 0)
    items.push({
      count:  discrepancies.length,
      detail: previewNames(discrepancies.map((item) => item.event.name)),
      href:   adminCollectionPath(COLLECTIONS.eventClosings),
      key:    'cash-discrepancies',
      label:  'Închideri de casă cu diferențe',
      roles:  ['treasurer'],
      signature: signatureOf(discrepancies.map((item) => `${item.event.id}:${item.discrepancy}`)),
      tone:   'critical',
    })

  if (membership.birthdays.length > 0)
    items.push({
      count:  membership.birthdays.length,
      detail: previewNames(membership.birthdays.map((birthday) => birthday.name)),
      href:   adminCollectionPath(COLLECTIONS.users),
      key:    'birthdays',
      label:  'Zile de naștere săptămâna aceasta',
      roles:  ['pr-director', 'hr-director', 'secretary'],
      signature: signatureOf(membership.birthdays.map((birthday) => `${birthday.id}:${birthday.date.toDateString()}`)),
      tone:   'info',
    })

  return items
})

export function filterActionsForRole(items: ActionItem[], role: string | null | undefined) {

  if (role && OVERSIGHT_ROLES.includes(role as BoardRole))
    return items
  return items.filter((item) => item.roles.includes(role as BoardRole))
}
