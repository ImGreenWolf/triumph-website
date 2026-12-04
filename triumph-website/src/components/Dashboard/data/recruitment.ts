import 'server-only'

import { cache } from 'react'
import type { Payload } from 'payload'

import type { Application, AspirementConfig, Comission } from '@/payload-types'
import { getRecruitmentStatus } from '@/utilities/recruitmentStatus'
import { getRotaryYearRange, getRotaryYearStart } from '@/utilities/rotaryYear'

import { APPLICATION_STATUS, COLLECTIONS, FIELDS, GLOBALS } from '../constants'
import { getRelationId } from '../Widgets/widgetUtils'

type ApplicationStatus = NonNullable<NonNullable<Application['reviewProcess']>['status']>

export const SCORE_CRITERIA = ['interact', 'teamPlayer', 'situatii', 'comunicare', 'leadership'] as const

export type ScoreCriterion = (typeof SCORE_CRITERIA)[number]

const MAX_DOCS = 10000

const PAST_FORM_REVIEW: ApplicationStatus[] = [
  APPLICATION_STATUS.coordinatorReview,
  APPLICATION_STATUS.interview,
  APPLICATION_STATUS.interviewWithdrawn,
  APPLICATION_STATUS.interviewed,
  APPLICATION_STATUS.absent,
  APPLICATION_STATUS.interviewPassed,
  APPLICATION_STATUS.interviewRejected,
]

const INVITED: ApplicationStatus[] = PAST_FORM_REVIEW.filter(
  (status) => status !== APPLICATION_STATUS.coordinatorReview,
)

const INTERVIEWED: ApplicationStatus[] = [
  APPLICATION_STATUS.interviewed,
  APPLICATION_STATUS.interviewPassed,
  APPLICATION_STATUS.interviewRejected,
]

function statusOf(application: Application): ApplicationStatus {
  return application.reviewProcess?.status ?? APPLICATION_STATUS.submitted
}

export const getRecruitmentAnalytics = cache(async (payload: Payload) => {

  const now   = new Date()
  const range = getRotaryYearRange(getRotaryYearStart(now))
  const [applicationsDocs, commissionsDocs, config] = await Promise.all([
    payload.find({
      collection: COLLECTIONS.applications,
      depth:      0,
      limit:      MAX_DOCS,
      pagination: false,
      select:     {
        createdAt:     true,
        reviewProcess: { comission: true, interviewScores: true, status: true },
      },
      where:      { createdAt: { greater_than_equal: range.start.toISOString() } },
    }),
    payload.find({
      collection: COLLECTIONS.commissions,
      depth:      0,
      limit:      MAX_DOCS,
      pagination: false,
      select:     { commissionNumber: true },
      sort:       FIELDS.commissionNumber,
    }),
    payload.findGlobal({ depth: 0, slug: GLOBALS.aspirementConfig }) as Promise<AspirementConfig>,
  ])
  const applications = applicationsDocs.docs as Application[]
  const statusCounts = new Map<ApplicationStatus, number>()
  const countIn      = (statuses: ApplicationStatus[]) =>
    applications.filter((application) => statuses.includes(statusOf(application))).length

  applications.forEach((application) => {
    const status = statusOf(application)

    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1)
  })

  const commissions = (commissionsDocs.docs as Comission[]).map((commission) => {
    const assigned = applications.filter(
      (application) => getRelationId(application.reviewProcess?.comission) === commission.id,
    )

    return {
      accepted:        assigned.filter((application) => statusOf(application) === APPLICATION_STATUS.interviewPassed).length,
      assigned:        assigned.length,
      id:              commission.id,
      number:          commission.commissionNumber,
      pendingDecision: assigned.filter((application) => statusOf(application) === APPLICATION_STATUS.interviewed).length,
    }
  })

  const scoreTotals = Object.fromEntries(SCORE_CRITERIA.map((key) => [key, { count: 0, sum: 0 }])) as Record<
    ScoreCriterion,
    { count: number; sum: number }
  >

  applications.forEach((application) => {
    const scores = application.reviewProcess?.interviewScores

    // Older applications store no score list at all, or a malformed one.
    if (!Array.isArray(scores))
      return

    scores.forEach((score) => {
      SCORE_CRITERIA.forEach((key) => {
        const value = score[key]

        if (typeof value === 'number') {
          scoreTotals[key].sum   += value
          scoreTotals[key].count += 1
        }
      })
    })
  })

  return {
    commissions,
    funnel: {
      accepted:    statusCounts.get(APPLICATION_STATUS.interviewPassed) ?? 0,
      forms:       applications.length,
      interviewed: countIn(INTERVIEWED),
      invited:     countIn(INVITED),
      passedForm:  countIn(PAST_FORM_REVIEW),
    },
    pending: {
      coordinatorReview: statusCounts.get(APPLICATION_STATUS.coordinatorReview) ?? 0,
      decision:          statusCounts.get(APPLICATION_STATUS.interviewed) ?? 0,
      formReview:        statusCounts.get(APPLICATION_STATUS.submitted) ?? 0,
    },
    scores: SCORE_CRITERIA.map((key) => ({
      average: scoreTotals[key].count ? scoreTotals[key].sum / scoreTotals[key].count : null,
      key,
    })),
    status:  getRecruitmentStatus(config.recruitment, now),
    statusCounts,
    total:   applications.length,
  }
})
