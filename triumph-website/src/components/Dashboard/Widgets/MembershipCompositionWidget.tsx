import type { WidgetServerProps } from 'payload'

import { formatRotaryYearLabel, getRotaryYearStart } from '@/utilities/rotaryYear'

import { Chart } from '../charts/Chart'
import { BAR_END_RADIUS, BAR_TOP_RADIUS, categoryAxis, valueAxis } from '../charts/renderChart'
import { MARKS } from '../charts/theme'
import { adminCollectionPath, COLLECTIONS, LIST_LIMITS } from '../constants'
import { getMembershipAnalytics, type RoleGroup } from '../data/members'
import { WidgetCard } from './shared'
import { KpiTile, SectionTitle } from './ui'
import { formatNumber, percentage } from './widgetUtils'

const CHART_WIDTH   = 420
const SCHOOL_ROW    = 30
const MONTHS_HEIGHT = 180
const MAX_LABEL     = 34

/** Below this many filled-in profiles a per-school chart says nothing. */
const MIN_KNOWN_SCHOOLS = 5

const ROLE_GROUPS: Array<{ key: RoleGroup; label: string }> = [
  { key: 'active', label: 'Activi' },
  { key: 'board', label: 'Board' },
  { key: 'aspirer', label: 'Aspiranți' },
  { key: 'passive', label: 'Pasivi' },
]

const monthFormatter = new Intl.DateTimeFormat('ro-RO', { month: 'short' })

function shorten(value: string) {
  return value.length > MAX_LABEL ? `${value.slice(0, MAX_LABEL - 1)}…` : value
}

export default async function MembershipCompositionWidget({ req }: WidgetServerProps) {

  const now        = new Date()
  const analytics  = await getMembershipAnalytics(req.payload)
  const topSchools = analytics.schools.slice(0, LIST_LIMITS.ranking)
  const otherCount = analytics.schools.slice(LIST_LIMITS.ranking).reduce((total, school) => total + school.count, 0)
  const knownSchools = analytics.totalMembers - analytics.unknownSchools
  const schoolRows = [...topSchools, ...(otherCount > 0 ? [{ count: otherCount, name: 'Alte licee' }] : [])].reverse()

  return (
    <WidgetCard
      actionHref={adminCollectionPath(COLLECTIONS.users)}
      actionLabel="Membri"
      eyebrow={formatRotaryYearLabel(getRotaryYearStart(now))}
      title="Componența clubului"
    >
      <div className="dash-kpis">
        {ROLE_GROUPS.map((group) => (
          <KpiTile
            helper={`${percentage(analytics.roleCounts[group.key], analytics.totalMembers)}% din total`}
            key={group.key}
            label={group.label}
            value={formatNumber(analytics.roleCounts[group.key])}
          />
        ))}
      </div>
      <div>
        <SectionTitle>Membri noi pe lună</SectionTitle>
        <Chart
          ariaLabel="Membri noi în fiecare lună a anului Rotary"
          build={(tokens) => ({
            grid:   { bottom: 4, containLabel: true, left: 4, right: 8, top: 16 },
            series: [
              {
                barMaxWidth: MARKS.barMaxWidth,
                data:        analytics.joinsByMonth.map((month) => month.count),
                itemStyle:   { borderRadius: BAR_TOP_RADIUS, color: tokens.categorical[0] },
                label:       { color: tokens.text, position: 'top', show: true, formatter: (params: { value: unknown }) => (Number(params.value) > 0 ? String(params.value) : '') },
                type:        'bar',
              },
            ],
            xAxis:  categoryAxis(tokens, analytics.joinsByMonth.map((month) => monthFormatter.format(month.month))),
            yAxis:  { ...valueAxis(tokens), minInterval: 1 },
          })}
          height={MONTHS_HEIGHT}
          tooltips={[analytics.joinsByMonth.map((month) => `${monthFormatter.format(month.month)}: ${formatNumber(month.count)} membri noi`)]}
          width={CHART_WIDTH}
        />
      </div>
      {knownSchools >= MIN_KNOWN_SCHOOLS ? (
        <div>
          <SectionTitle>Licee</SectionTitle>
          <Chart
            ariaLabel="Numărul de membri pe liceu"
            build={(tokens) => ({
              grid:   { bottom: 4, containLabel: true, left: 4, right: 36, top: 4 },
              series: [
                {
                  barMaxWidth: MARKS.barMaxWidth - 6,
                  data:        schoolRows.map((school) => school.count),
                  itemStyle:   { borderRadius: BAR_END_RADIUS, color: tokens.categorical[0] },
                  label:       { color: tokens.text, position: 'right', show: true },
                  type:        'bar',
                },
              ],
              xAxis:  { ...valueAxis(tokens), show: false },
              yAxis:  { ...categoryAxis(tokens, schoolRows.map((school) => shorten(school.name))), axisLine: { show: false } },
            })}
            height={Math.max(SCHOOL_ROW * 2, schoolRows.length * SCHOOL_ROW + 8)}
            tooltips={[schoolRows.map((school) => `${school.name}: ${formatNumber(school.count)} membri`)]}
            width={CHART_WIDTH}
          />
          {analytics.unknownSchools > 0 ? (
            <p className="dash-muted" style={{ margin: '6px 0 0' }}>
              {formatNumber(analytics.unknownSchools)} membri nu au liceul completat.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="dash-muted" style={{ margin: 0 }}>
          Doar {formatNumber(knownSchools)} din {formatNumber(analytics.totalMembers)} membri au liceul completat în profil,
          prea puțini pentru o statistică pe licee.
        </p>
      )}
    </WidgetCard>
  )
}
