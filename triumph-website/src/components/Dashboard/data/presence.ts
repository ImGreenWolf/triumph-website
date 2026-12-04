import 'server-only'

import { cache } from 'react'
import { getPayload, type Payload } from 'payload'

import type { AbsenceMotivation, Attendance, Meeting, User } from '@/payload-types'
import {
  calculateMeetingMemberAttendance,
  meetingAttendanceMemberRoles,
} from '@/utilities/meetingAttendance'
import { canCalculateMeetingAbsences } from '@/utilities/meetingTime'
import { getRotaryYearQueryBounds, getRotaryYearStart } from '@/utilities/rotaryYear'

import { ATTENDANCE_STATUS, COLLECTIONS, FIELDS, MOTIVATION_STATUS, THRESHOLDS } from '../constants'
import { formatShortDate, getRelationId, percentage } from '../Widgets/widgetUtils'

type PresenceStatus = Attendance['status']

export type PresenceStatusCounts = Record<PresenceStatus, number>

export type MeetingPresencePoint = PresenceStatusCounts & {
  date: string
  id: string
  label: string
  rate: number
  total: number
}

export type MemberPresenceStats = PresenceStatusCounts & {
  consecutiveAbsences: number
  joinedAt: string
  lastPresentAt: string | null
  memberId: string
  name: string
  rate: number
  role: User['role']
  total: number
}

export type PresenceOverview = PresenceStatusCounts & {
  attendanceRate: number
  expectedRecords: number
  memberCount: number
  meetingCount: number
  recentRate: number
}

export type PresenceSource = {
  attendance: Attendance[]
  meetings: Meeting[]
  members: User[]
  motivations: AbsenceMotivation[]
  now: Date
}

const MAX_DOCS = 10000

export function emptyCounts(): PresenceStatusCounts {

  return {
    absent:    0,
    late:      0,
    motivated: 0,
    present:   0,
  }
}

async function readPresenceSource(payload: Payload, now: Date): Promise<PresenceSource> {

  const bounds = getRotaryYearQueryBounds(getRotaryYearStart(now), now)
  const [membersDocs, meetingsDocs] = await Promise.all([
    payload.find({
      collection: COLLECTIONS.users,
      depth:      0,
      limit:      MAX_DOCS,
      pagination: false,
      select:     { joinedAt: true, name: true, role: true },
      sort:       FIELDS.joinedAt,
      where:      { role: { in: meetingAttendanceMemberRoles } },
    }),
    payload.find({
      collection: COLLECTIONS.meetings,
      depth:      0,
      limit:      MAX_DOCS,
      pagination: false,
      select:     { durationMinutes: true, endedBufferMinutes: true, meetingDate: true },
      sort:       FIELDS.meetingDate,
      where:      {
        meetingDate: {
          greater_than_equal: bounds.start.toISOString(),
          [bounds.endOperator]: bounds.end.toISOString(),
        },
      },
    }),
  ])
  const meetings   = (meetingsDocs.docs as Meeting[]).filter((meeting) =>
    canCalculateMeetingAbsences(meeting, now),
  )
  const meetingIds = meetings.map((meeting) => meeting.id)

  if (meetingIds.length === 0)
    return { attendance: [], meetings, members: membersDocs.docs as User[], motivations: [], now }

  const [attendanceDocs, motivationDocs] = await Promise.all([
    payload.find({
      collection: COLLECTIONS.attendance,
      depth:      0,
      limit:      MAX_DOCS,
      pagination: false,
      select:     { meeting: true, member: true, status: true },
      where:      { meeting: { in: meetingIds } },
    }),
    payload.find({
      collection: COLLECTIONS.absenceMotivations,
      depth:      0,
      limit:      MAX_DOCS,
      pagination: false,
      select:     { meeting: true, member: true, status: true },
      where:      {
        meeting: { in: meetingIds },
        status:  { equals: MOTIVATION_STATUS.accepted },
      },
    }),
  ])

  return {
    attendance:  attendanceDocs.docs as Attendance[],
    meetings,
    members:     membersDocs.docs as User[],
    motivations: motivationDocs.docs as AbsenceMotivation[],
    now,
  }
}

/** Reads the year's presence data, retrying once when a dev reload closed the Mongo connection. */
export async function loadPresenceSource(payload: Payload, now = new Date()): Promise<PresenceSource> {

  try {
    return await readPresenceSource(payload, now)
  } catch (error) {
    // Payload HMR closes the shared Mongo connection while widgets can still be
    // reading. getPayload waits for the reload; retry once, in development only.
    if (
      process.env.NODE_ENV !== 'development' ||
      !(error instanceof Error) ||
      error.name !== 'MongoTopologyClosedError'
    )
      throw error

    const refreshed = await getPayload({ config: payload.config })

    return readPresenceSource(refreshed, now)
  }
}

/** One read per request, shared by every widget that needs attendance. */
export const getPresenceSource = cache((payload: Payload) => loadPresenceSource(payload))

function groupByMeeting<T extends { meeting: Attendance['meeting'] }>(records: T[]) {

  const grouped = new Map<string, T[]>()

  records.forEach((record) => {
    const meetingId = getRelationId(record.meeting)
    const list      = grouped.get(meetingId) ?? []

    list.push(record)
    grouped.set(meetingId, list)
  })
  return grouped
}

/** Every finished meeting of the rotary year with its resolved member statuses, oldest first. */
function resolveMeetings(source: PresenceSource) {

  const attendanceByMeeting  = groupByMeeting(source.attendance)
  const motivationsByMeeting = groupByMeeting(source.motivations)

  return source.meetings.map((meeting) => ({
    meeting,
    records: calculateMeetingMemberAttendance({
      attendance:  attendanceByMeeting.get(meeting.id) ?? [],
      meeting,
      members:     source.members,
      motivations: motivationsByMeeting.get(meeting.id) ?? [],
      now:         source.now,
    }),
  }))
}

const getResolvedMeetings = cache(async (payload: Payload) => resolveMeetings(await getPresenceSource(payload)))

export function buildMeetingPoints(source: PresenceSource): MeetingPresencePoint[] {

  return resolveMeetings(source).map(({ meeting, records }) => {
    const counts = emptyCounts()

    records.forEach((record) => {
      counts[record.status] += 1
    })
    return {
      ...counts,
      date:  meeting.meetingDate,
      id:    meeting.id,
      label: formatShortDate(meeting.meetingDate),
      rate:  percentage(counts.present + counts.late, records.length),
      total: records.length,
    }
  })
}

export const getMeetingPoints = cache(async (payload: Payload) => buildMeetingPoints(await getPresenceSource(payload)))

export function buildPresenceOverview(source: PresenceSource, points: MeetingPresencePoint[]): PresenceOverview {

  const counts        = emptyCounts()
  let expectedRecords = 0

  points.forEach((point) => {
    counts.absent    += point.absent
    counts.late      += point.late
    counts.motivated += point.motivated
    counts.present   += point.present
    expectedRecords  += point.total
  })

  const recent         = points.slice(-THRESHOLDS.trendWindowMeetings)
  const recentAttended = recent.reduce((total, point) => total + point.present + point.late, 0)
  const recentExpected = recent.reduce((total, point) => total + point.total, 0)

  return {
    ...counts,
    attendanceRate: percentage(counts.present + counts.late, expectedRecords),
    expectedRecords,
    meetingCount:   points.length,
    memberCount:    source.members.length,
    recentRate:     percentage(recentAttended, recentExpected),
  }
}

export const getPresenceOverview = cache(async (payload: Payload) => {

  const [source, points] = await Promise.all([getPresenceSource(payload), getMeetingPoints(payload)])

  return buildPresenceOverview(source, points)
})

export function buildMemberPresenceStats(
  source: PresenceSource,
  resolved = resolveMeetings(source),
): MemberPresenceStats[] {

  const stats = new Map<string, MemberPresenceStats>()

  source.members.forEach((member) => {
    stats.set(member.id, {
      ...emptyCounts(),
      consecutiveAbsences: 0,
      joinedAt:            member.joinedAt,
      lastPresentAt:       null,
      memberId:            member.id,
      name:                member.name || member.id,
      rate:                0,
      role:                member.role,
      total:               0,
    })
  })

  // Meetings are oldest first, so the streak ends up as the trailing run of absences.
  resolved.forEach(({ meeting, records }) => {
    records.forEach((record) => {
      const entry = stats.get(record.memberId)

      if (!entry)
        return

      entry[record.status] += 1
      entry.total          += 1

      if (record.status === ATTENDANCE_STATUS.absent)
        entry.consecutiveAbsences += 1
      else if (record.status !== ATTENDANCE_STATUS.motivated)
        entry.consecutiveAbsences = 0

      if (record.status === ATTENDANCE_STATUS.present || record.status === ATTENDANCE_STATUS.late)
        entry.lastPresentAt = meeting.meetingDate
    })
  })

  return [...stats.values()].map((entry) => ({
    ...entry,
    rate: percentage(entry.present + entry.late, entry.total),
  }))
}

export const getMemberPresenceStats = cache(async (payload: Payload) => {

  const [source, resolved] = await Promise.all([getPresenceSource(payload), getResolvedMeetings(payload)])

  return buildMemberPresenceStats(source, resolved)
})
