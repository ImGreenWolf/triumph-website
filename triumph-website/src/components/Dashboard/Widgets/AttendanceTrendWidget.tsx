import type { WidgetServerProps } from 'payload'

import { formatRotaryYearLabel, getRotaryYearStart } from '@/utilities/rotaryYear'

import { Chart } from '../charts/Chart'
import { BAR_TOP_RADIUS, categoryAxis, legend, valueAxis } from '../charts/renderChart'
import { MARKS } from '../charts/theme'
import { adminCollectionPath, ATTENDANCE_STATUS, COLLECTIONS, EMPTY_PLACEHOLDER, META_SEPARATOR, THRESHOLDS } from '../constants'
import { getMeetingPoints, getPresenceOverview, type MeetingPresencePoint } from '../data/presence'
import { WidgetCard } from './shared'
import { DeltaBadge, EmptyState, KpiTile } from './ui'
import { formatNumber } from './widgetUtils'

const CHART_WIDTH  = 900
const CHART_HEIGHT = 300

const STATUS_SERIES = [
  { key: ATTENDANCE_STATUS.present, label: 'Prezenți' },
  { key: ATTENDANCE_STATUS.late, label: 'Întârziați' },
  { key: ATTENDANCE_STATUS.motivated, label: 'Motivați' },
  { key: ATTENDANCE_STATUS.absent, label: 'Absenți' },
] as const

function share(point: MeetingPresencePoint, key: (typeof STATUS_SERIES)[number]['key']) {
  return point.total ? Math.round((point[key] / point.total) * 1000) / 10 : 0
}

export default async function AttendanceTrendWidget({ req }: WidgetServerProps) {

  const now = new Date()
  const [points, overview] = await Promise.all([
    getMeetingPoints(req.payload),
    getPresenceOverview(req.payload),
  ])
  const best  = points.reduce<MeetingPresencePoint | null>((top, point) => (!top || point.rate > top.rate ? point : top), null)
  const worst = points.reduce<MeetingPresencePoint | null>((low, point) => (!low || point.rate < low.rate ? point : low), null)
  const tooltips = STATUS_SERIES.map((series) =>
    points.map(
      (point) =>
        `${point.label}\n${series.label}: ${formatNumber(point[series.key])} (${share(point, series.key)}%)\nPrezență: ${point.rate}%${META_SEPARATOR}${formatNumber(point.total)} membri`,
    ),
  )

  return (
    <WidgetCard
      actionHref={adminCollectionPath(COLLECTIONS.meetings)}
      actionLabel="Întâlniri"
      eyebrow={formatRotaryYearLabel(getRotaryYearStart(now))}
      title="Evoluția prezenței"
    >
      {points.length === 0 ? (
        <EmptyState>Nu există încă întâlniri finalizate în acest an Rotary.</EmptyState>
      ) : (
        <>
          <div className="dash-kpis">
            <KpiTile
              delta={
                points.length > THRESHOLDS.trendWindowMeetings ? (
                  <DeltaBadge suffix=" pp" value={overview.recentRate - overview.attendanceRate} />
                ) : undefined
              }
              helper={`ultimele ${THRESHOLDS.trendWindowMeetings} întâlniri față de media anului`}
              label="Prezență medie"
              value={`${overview.attendanceRate}%`}
            />
            <KpiTile
              helper={best ? `${best.label}${META_SEPARATOR}cea mai slabă: ${worst?.label} (${worst?.rate}%)` : undefined}
              label="Cea mai bună întâlnire"
              value={best ? `${best.rate}%` : EMPTY_PLACEHOLDER}
            />
            <KpiTile
              helper={`${formatNumber(overview.motivated)} motivate${META_SEPARATOR}${formatNumber(overview.late)} întârzieri`}
              label="Absențe nemotivate"
              value={formatNumber(overview.absent)}
            />
          </div>
          <Chart
            ariaLabel="Distribuția prezenței pe fiecare întâlnire, în procente"
            build={(tokens) => {
              const colors = [tokens.status.good, tokens.status.warning, tokens.neutral, tokens.status.critical]

              return {
                grid:    { bottom: 28, containLabel: true, left: 4, right: 84, top: 36 },
                legend:  legend(tokens, STATUS_SERIES.map((series) => series.label)),
                series:  STATUS_SERIES.map((series, index) => ({
                  barMaxWidth: MARKS.barMaxWidth,
                  data:        points.map((point) => share(point, series.key)),
                  itemStyle:   {
                    borderColor:  tokens.surface,
                    borderRadius: index === STATUS_SERIES.length - 1 ? BAR_TOP_RADIUS : 0,
                    borderWidth:  MARKS.gap / 2,
                    color:        colors[index],
                  },
                  markLine:    index === 0
                    ? {
                        data:      [{ name: 'Media anului', yAxis: overview.attendanceRate }],
                        label:     { color: tokens.textSecondary, formatter: `media ${overview.attendanceRate}%`, position: 'end' },
                        lineStyle: { color: tokens.text, type: 'solid', width: 1 },
                        silent:    true,
                        symbol:    'none',
                      }
                    : undefined,
                  name:        series.label,
                  stack:       'attendance',
                  type:        'bar',
                })),
                xAxis:   categoryAxis(tokens, points.map((point) => point.label)),
                yAxis:   valueAxis(tokens, { max: 100, percent: true }),
              }
            }}
            height={CHART_HEIGHT}
            tooltips={tooltips}
            width={CHART_WIDTH}
          />
        </>
      )}
    </WidgetCard>
  )
}
