import 'server-only'

import { cache } from 'react'
import type { Payload } from 'payload'

import type { AbsenceMotivation, GalleryPhoto, Meeting, User } from '@/payload-types'
import { getMonthKey } from '@/utilities/memberDues'
import { getRotaryYearRange, getRotaryYearStart } from '@/utilities/rotaryYear'

import { COLLECTIONS, DAY_MS, FIELDS, GALLERY_STATUS, MOTIVATION_STATUS } from '../constants'
import { getRelationId } from '../Widgets/widgetUtils'

const MAX_DOCS = 10000

export type PendingMotivation = {
  ageDays: number
  id: string
  meetingDate: string | null
  memberName: string
}

function nameOf(value: unknown) {

  if (value && typeof value === 'object' && 'name' in value)
    return (value as User).name || (value as User).id
  return getRelationId(value)
}

export const getMeetingOperations = cache(async (payload: Payload) => {

  const now = new Date()
  const [upcomingDocs, pendingDocs, reviewedDocs] = await Promise.all([
    payload.find({
      collection: COLLECTIONS.meetings,
      depth:      0,
      limit:      3,
      sort:       FIELDS.meetingDate,
      where:      { meetingDate: { greater_than_equal: now.toISOString() } },
    }),
    payload.find({
      collection: COLLECTIONS.absenceMotivations,
      depth:      1,
      limit:      MAX_DOCS,
      pagination: false,
      sort:       FIELDS.createdAt,
      where:      { status: { equals: MOTIVATION_STATUS.pending } },
    }),
    payload.find({
      collection: COLLECTIONS.absenceMotivations,
      depth:      0,
      limit:      MAX_DOCS,
      pagination: false,
      select:     { createdAt: true, reviewedAt: true },
      where:      {
        createdAt:  { greater_than_equal: getRotaryYearRange(getRotaryYearStart(now)).start.toISOString() },
        reviewedAt: { exists: true },
      },
    }),
  ])
  const pending: PendingMotivation[] = (pendingDocs.docs as AbsenceMotivation[]).map((motivation) => ({
    ageDays:     Math.floor((now.getTime() - new Date(motivation.createdAt).getTime()) / DAY_MS),
    id:          motivation.id,
    meetingDate: typeof motivation.meeting === 'object' ? (motivation.meeting as Meeting).meetingDate : null,
    memberName:  nameOf(motivation.member),
  }))
  const turnarounds = (reviewedDocs.docs as AbsenceMotivation[])
    .filter((motivation) => motivation.reviewedAt)
    .map((motivation) => new Date(motivation.reviewedAt!).getTime() - new Date(motivation.createdAt).getTime())
    // Imported motivations can carry a review date older than the record itself.
    .filter((duration) => duration >= 0)
  const averageTurnaroundDays = turnarounds.length
    ? turnarounds.reduce((total, value) => total + value, 0) / turnarounds.length / DAY_MS
    : null

  return {
    averageTurnaroundDays,
    nextMeeting:    (upcomingDocs.docs as Meeting[])[0] ?? null,
    pending,
    upcoming:       upcomingDocs.docs as Meeting[],
    upcomingCount:  upcomingDocs.totalDocs,
  }
})

export const getGalleryAnalytics = cache(async (payload: Payload) => {

  const now   = new Date()
  const range = getRotaryYearRange(getRotaryYearStart(now))
  const result = await payload.find({
    collection: COLLECTIONS.galleryPhotos,
    depth:      1,
    limit:      MAX_DOCS,
    pagination: false,
    select:     {
      createdAt:   true,
      event:       true,
      reviewedAt:  true,
      status:      true,
      submittedAt: true,
      uploadedBy:  true,
      visibility:  true,
    },
  })
  const photos       = result.docs as GalleryPhoto[]
  const pending      = photos.filter((photo) => photo.status === GALLERY_STATUS.pending)
  const approved     = photos.filter((photo) => photo.status === GALLERY_STATUS.approved)
  const contributors = new Map<string, { count: number; name: string }>()
  const eventsWithPhotos = new Set<string>()
  const submittedAt  = (photo: GalleryPhoto) => new Date(photo.submittedAt || photo.createdAt)

  approved.forEach((photo) => {
    if (photo.event)
      eventsWithPhotos.add(getRelationId(photo.event))

    if (submittedAt(photo) < range.start || !photo.uploadedBy)
      return

    const id    = getRelationId(photo.uploadedBy)
    const entry = contributors.get(id) ?? { count: 0, name: nameOf(photo.uploadedBy) }

    entry.count += 1
    contributors.set(id, entry)
  })

  const oldestPending = pending.reduce<Date | null>((oldest, photo) => {
    const date = submittedAt(photo)

    return !oldest || date < oldest ? date : oldest
  }, null)

  const approvedByMonth = new Map<string, { count: number; month: Date }>()

  for (let cursor = new Date(range.start); cursor <= now; cursor.setMonth(cursor.getMonth() + 1)) {
    const month = new Date(cursor.getFullYear(), cursor.getMonth(), 1)

    approvedByMonth.set(getMonthKey(month), { count: 0, month })
  }
  approved.forEach((photo) => {
    const entry = approvedByMonth.get(getMonthKey(submittedAt(photo)))

    if (entry)
      entry.count += 1
  })

  return {
    approvedByMonth:  [...approvedByMonth.values()],
    approvedThisYear: approved.filter((photo) => submittedAt(photo) >= range.start).length,
    contributors:     [...contributors.values()].sort((left, right) => right.count - left.count),
    eventsWithPhotos,
    oldestPendingDays: oldestPending ? Math.floor((now.getTime() - oldestPending.getTime()) / DAY_MS) : null,
    pending,
    rejected:         photos.filter((photo) => photo.status === GALLERY_STATUS.rejected).length,
    total:            photos.length,
  }
})
