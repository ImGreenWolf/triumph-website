import type { WidgetServerProps } from 'payload'

import { boardRoles, type BoardRole } from '@/utilities/membersAccess'
import { formatRotaryYearLabel, getRotaryYearStart } from '@/utilities/rotaryYear'

import { BOARD_ROLE_LABELS, DAY_MS, META_SEPARATOR, THRESHOLDS } from '../constants'
import { getDuesAnalytics } from '../data/dues'
import { getEventAnalytics } from '../data/events'
import { getMembershipAnalytics } from '../data/members'
import { getMeetingOperations } from '../data/operations'
import { getMeetingPoints, getPresenceOverview } from '../data/presence'
import { getRecruitmentAnalytics } from '../data/recruitment'
import { WidgetCard } from './shared'
import { DeltaBadge, KpiTile, StatusPill, type StatusTone } from './ui'
import { formatCurrency, formatDateTime, formatNumber } from './widgetUtils'

const RECRUITMENT_STATE: Record<string, { label: string; tone: StatusTone }> = {
  closed:       { label: 'Închisă', tone: 'info' },
  open:         { label: 'Deschisă', tone: 'good' },
  unconfigured: { label: 'Neconfigurată', tone: 'warning' },
  upcoming:     { label: 'Urmează', tone: 'info' },
}

function countdown(date: Date, now: Date) {

  const days = Math.floor((date.getTime() - now.getTime()) / DAY_MS)

  if (days <= 0)
    return 'astăzi'
  if (days === 1)
    return 'mâine'
  return `în ${formatNumber(days)} zile`
}

export default async function ClubPulseWidget({ req }: WidgetServerProps) {

  const { payload, user } = req
  const now = new Date()
  const [overview, points, dues, events, membership, meetings, recruitment] = await Promise.all([
    getPresenceOverview(payload),
    getMeetingPoints(payload),
    getDuesAnalytics(payload),
    getEventAnalytics(payload),
    getMembershipAnalytics(payload),
    getMeetingOperations(payload),
    getRecruitmentAnalytics(payload),
  ])
  const role          = user?.role as BoardRole | undefined
  const roleLabel     = role && boardRoles.includes(role) ? BOARD_ROLE_LABELS[role] : null
  const firstName     = user?.name?.split(' ')[0]
  const nextMeeting   = meetings.nextMeeting
  const horizon       = now.getTime() + THRESHOLDS.upcomingEventsDays * DAY_MS
  const upcoming      = events.filter(
    (item) => !item.isPast && item.startDate && item.startDate.getTime() <= horizon,
  )
  const upcomingPeople = upcoming.reduce((total, item) => total + item.metrics.activePeople, 0)
  const activeMembers = membership.roleCounts.active + membership.roleCounts.board
  const trendDelta    = overview.recentRate - overview.attendanceRate
  const recruitmentState = RECRUITMENT_STATE[recruitment.status.state] ?? RECRUITMENT_STATE.unconfigured

  return (
    <WidgetCard eyebrow={formatRotaryYearLabel(getRotaryYearStart(now))} title={`Salut${firstName ? `, ${firstName}` : ''}!`}>
      <p className="dash-muted" style={{ margin: 0, fontSize: 13 }}>
        {roleLabel ? `${roleLabel}${META_SEPARATOR}` : ''}
        {nextMeeting
          ? `Următoarea întâlnire: ${formatDateTime(nextMeeting.meetingDate)} (${countdown(new Date(nextMeeting.meetingDate), now)})`
          : 'Nu este programată nicio întâlnire.'}
      </p>
      <div className="dash-kpis">
        <KpiTile
          helper={`${formatNumber(membership.newThisYear)} noi anul acesta${META_SEPARATOR}${formatNumber(membership.roleCounts.aspirer)} aspiranți${META_SEPARATOR}${formatNumber(membership.roleCounts.passive)} pasivi`}
          label="Membri activi"
          trend={membership.joinsByMonth.reduce<number[]>((series, month) => {
            series.push((series.at(-1) ?? 0) + month.count)
            return series
          }, [])}
          value={formatNumber(activeMembers)}
        />
        <KpiTile
          delta={
            points.length > THRESHOLDS.trendWindowMeetings ? (
              <DeltaBadge suffix=" pp" value={trendDelta} />
            ) : undefined
          }
          helper={`media anului${META_SEPARATOR}ultimele ${THRESHOLDS.trendWindowMeetings} întâlniri: ${overview.recentRate}%`}
          label="Prezență la întâlniri"
          trend={points.map((point) => point.rate)}
          value={`${overview.attendanceRate}%`}
        />
        <KpiTile
          helper={`${formatCurrency(dues.summary.totalPaid)} încasat${META_SEPARATOR}${formatCurrency(dues.summary.totalOwed)} restanță`}
          label="Cotizații acoperite"
          trend={dues.months.map((month) =>
            month.expected ? Math.round(((month.paid + month.waived) / month.expected) * 100) : 0,
          )}
          value={`${dues.collectionRate}%`}
        />
        <KpiTile
          helper={`${formatNumber(upcomingPeople)} persoane înscrise în următoarele ${THRESHOLDS.upcomingEventsDays} zile`}
          label="Evenimente apropiate"
          value={formatNumber(upcoming.length)}
        />
        <KpiTile
          helper={`${formatNumber(recruitment.total)} aplicații${META_SEPARATOR}${formatNumber(recruitment.funnel.accepted)} acceptați`}
          label="Recrutare"
          value={<StatusPill label={recruitmentState.label} tone={recruitmentState.tone} />}
        />
      </div>
    </WidgetCard>
  )
}
