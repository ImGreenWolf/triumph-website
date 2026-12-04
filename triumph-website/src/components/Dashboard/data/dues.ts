import 'server-only'

import { cache } from 'react'
import type { Payload } from 'payload'

import {
  getAllMembersDuesSummary,
  getMonthKey,
  MONTHLY_DUE,
  OVERDUE_GRACE_MONTHS,
} from '@/utilities/memberDues'
import { getRotaryYearRange, getRotaryYearStart } from '@/utilities/rotaryYear'

import { THRESHOLDS } from '../constants'
import { percentage } from '../Widgets/widgetUtils'

export type DuesMonth = {
  expected: number
  key: string
  month: Date
  overdue: number
  paid: number
  paidAmount: number
  waived: number
}

export type AgingBucket = {
  amount: number
  key: 'one' | 'few' | 'many'
  members: number
}

export const getDuesSummary = cache(async (payload: Payload) => {
  return getAllMembersDuesSummary(payload, new Date())
})

function monthsLeftInRotaryYear(now: Date) {

  const end = getRotaryYearRange(getRotaryYearStart(now)).endExclusive

  return Math.max(0, (end.getFullYear() - now.getFullYear()) * 12 + end.getMonth() - now.getMonth() - 1)
}

export const getDuesAnalytics = cache(async (payload: Payload) => {

  const now     = new Date()
  const summary = await getDuesSummary(payload)
  const months  = new Map<string, DuesMonth>()

  summary.memberSummaries.forEach((memberSummary) => {
    memberSummary.dues.forEach((due) => {
      const key   = getMonthKey(due.month)
      const entry = months.get(key) ?? {
        expected:   0,
        key,
        month:      due.month,
        overdue:    0,
        paid:       0,
        paidAmount: 0,
        waived:     0,
      }

      entry.expected += 1

      if (due.waived)
        entry.waived += 1
      else if (due.paid) {
        entry.paid       += 1
        entry.paidAmount += due.payment?.amount ?? MONTHLY_DUE
      } else if (!due.isCurrentMonth)
        entry.overdue += 1
      months.set(key, entry)
    })
  })

  const debtors = summary.memberSummaries
    .filter((memberSummary) => memberSummary.overdueCount > 0)
    .sort(
      (left, right) => right.totalOwed - left.totalOwed || right.overdueCount - left.overdueCount,
    )
  const buckets: AgingBucket[] = [
    { amount: 0, key: 'one', members: 0 },
    { amount: 0, key: 'few', members: 0 },
    { amount: 0, key: 'many', members: 0 },
  ]

  debtors.forEach((memberSummary) => {
    const bucket =
      memberSummary.overdueCount === 1
        ? buckets[0]
        : memberSummary.overdueCount < OVERDUE_GRACE_MONTHS
          ? buckets[1]
          : buckets[2]

    bucket.members += 1
    bucket.amount  += memberSummary.totalOwed
  })

  const dueMonths      = summary.totalCoveredCount + summary.totalOverdueCount
  const payingMembers  = summary.memberSummaries.length
  const remainingMonths = monthsLeftInRotaryYear(now)

  return {
    buckets,
    collectionRate:   percentage(summary.totalCoveredCount, dueMonths),
    criticalDebtors:  debtors.filter(
      (memberSummary) => memberSummary.overdueCount > THRESHOLDS.criticalOverdueMonths,
    ),
    debtors,
    months:           [...months.values()].sort((left, right) => left.month.getTime() - right.month.getTime()),
    payingMembers,
    // What the year still brings in if every paying member covers every remaining month.
    projectedRemaining: remainingMonths * payingMembers * MONTHLY_DUE,
    remainingMonths,
    summary,
  }
})
