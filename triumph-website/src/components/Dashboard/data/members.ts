import 'server-only'

import { cache } from 'react'
import type { Payload } from 'payload'

import type { Comission, User } from '@/payload-types'
import { getMonthKey } from '@/utilities/memberDues'
import { isBoardMember } from '@/utilities/membersAccess'
import { getRotaryYearRange, getRotaryYearStart } from '@/utilities/rotaryYear'

import { COLLECTIONS, DAY_MS, MEMBER_ROLE, THRESHOLDS } from '../constants'
import { getRelationId } from '../Widgets/widgetUtils'
import { getDuesSummary } from './dues'
import { getMemberPresenceStats } from './presence'

export type RoleGroup = 'board' | 'active' | 'passive' | 'aspirer'

export type UpcomingBirthday = {
  date: Date
  daysUntil: number
  id: string
  name: string
}

const MAX_DOCS = 10000

export const getAllUsers = cache(async (payload: Payload) => {

  const result = await payload.find({
    collection: COLLECTIONS.users,
    depth:      0,
    limit:      MAX_DOCS,
    pagination: false,
    select:     { birthday: true, highschool: true, joinedAt: true, name: true, role: true },
  })

  return result.docs as User[]
})

export function getRoleGroup(role: User['role']): RoleGroup {

  if (isBoardMember({ role }))
    return 'board'
  if (role === MEMBER_ROLE.aspirer)
    return 'aspirer'
  if (role === MEMBER_ROLE.passive)
    return 'passive'
  return 'active'
}

function nextBirthday(birthday: string, today: Date) {

  const source = new Date(birthday)
  const next   = new Date(today.getFullYear(), source.getMonth(), source.getDate())

  if (next < today)
    next.setFullYear(today.getFullYear() + 1)
  return next
}

export const getMembershipAnalytics = cache(async (payload: Payload) => {

  const now        = new Date()
  const today      = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const range      = getRotaryYearRange(getRotaryYearStart(now))
  const users      = await getAllUsers(payload)
  const roleCounts: Record<RoleGroup, number> = { active: 0, aspirer: 0, board: 0, passive: 0 }
  const schools    = new Map<string, number>()
  const joins      = new Map<string, { count: number; month: Date }>()
  const birthdays: UpcomingBirthday[] = []

  for (let cursor = new Date(range.start); cursor <= now; cursor.setMonth(cursor.getMonth() + 1)) {
    const month = new Date(cursor)

    joins.set(getMonthKey(month), { count: 0, month })
  }

  users.forEach((user) => {
    roleCounts[getRoleGroup(user.role)] += 1

    if (user.highschool)
      schools.set(user.highschool, (schools.get(user.highschool) ?? 0) + 1)

    const joinedAt = new Date(user.joinedAt)
    const join     = joins.get(getMonthKey(joinedAt))

    if (join && joinedAt >= range.start)
      join.count += 1

    if (user.birthday) {
      const date      = nextBirthday(user.birthday, today)
      const daysUntil = Math.round((date.getTime() - today.getTime()) / DAY_MS)

      if (daysUntil < THRESHOLDS.birthdayWindowDays)
        birthdays.push({ date, daysUntil, id: user.id, name: user.name || user.id })
    }
  })

  return {
    birthdays:      birthdays.sort((left, right) => left.daysUntil - right.daysUntil),
    joinsByMonth:   [...joins.values()],
    newThisYear:    users.filter((user) => new Date(user.joinedAt) >= range.start).length,
    roleCounts,
    schools:        [...schools.entries()]
      .map(([name, count]) => ({ count, name }))
      .sort((left, right) => right.count - left.count),
    totalMembers:   users.length,
    unknownSchools: users.filter((user) => !user.highschool).length,
  }
})

export const getAspirerProgress = cache(async (payload: Payload) => {

  const now = new Date()
  const [users, presence, dues, commissionsDocs] = await Promise.all([
    getAllUsers(payload),
    getMemberPresenceStats(payload),
    getDuesSummary(payload),
    payload.find({
      collection: COLLECTIONS.commissions,
      depth:      0,
      limit:      MAX_DOCS,
      pagination: false,
      select:     { aspirers: true, commissionNumber: true },
    }),
  ])
  const commissionByAspirer = new Map<string, number>()

  ;(commissionsDocs.docs as Comission[]).forEach((commission) => {
    if (!Array.isArray(commission.aspirers))
      return

    commission.aspirers.forEach((aspirer) => {
      commissionByAspirer.set(getRelationId(aspirer), commission.commissionNumber)
    })
  })

  const presenceById = new Map(presence.map((entry) => [entry.memberId, entry]))
  const duesById     = new Map(dues.memberSummaries.map((entry) => [entry.memberId, entry]))

  return users
    .filter((user) => user.role === MEMBER_ROLE.aspirer)
    .map((user) => ({
      commission:   commissionByAspirer.get(user.id) ?? null,
      daysSinceJoin: Math.max(0, Math.floor((now.getTime() - new Date(user.joinedAt).getTime()) / DAY_MS)),
      dues:         duesById.get(user.id) ?? null,
      id:           user.id,
      name:         user.name || user.id,
      presence:     presenceById.get(user.id) ?? null,
    }))
    .sort((left, right) => (left.presence?.rate ?? 0) - (right.presence?.rate ?? 0))
})
