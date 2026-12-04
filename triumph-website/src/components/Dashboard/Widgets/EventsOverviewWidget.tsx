import type { WidgetServerProps } from 'payload'

import { formatRotaryYearLabel, getRotaryYearStart } from '@/utilities/rotaryYear'

import { Chart } from '../charts/Chart'
import { BAR_TOP_RADIUS, categoryAxis, legend, valueAxis } from '../charts/renderChart'
import { MARKS } from '../charts/theme'
import { adminCollectionPath, COLLECTIONS, LIST_LIMITS, META_SEPARATOR, THRESHOLDS } from '../constants'
import { getEventAnalytics } from '../data/events'
import { WidgetCard } from './shared'
import { DataTable, KpiTile, Meter, SectionTitle } from './ui'
import { formatNumber, formatShortDate, percentage } from './widgetUtils'

const CHART_WIDTH  = 900
const CHART_HEIGHT = 240
const FULL_PERCENT = 90
const MAX_LABEL    = 16

function shorten(value: string) {
  return value.length > MAX_LABEL ? `${value.slice(0, MAX_LABEL - 1)}…` : value
}

export default async function EventsOverviewWidget({ req }: WidgetServerProps) {

  const now      = new Date()
  const events   = await getEventAnalytics(req.payload)
  const upcoming = events.filter((item) => !item.isPast)
  const past     = events.filter((item) => item.isPast && item.metrics.activeCount > 0)
  const present  = past.reduce((total, item) => total + item.metrics.presentCount, 0)
  const absent   = past.reduce((total, item) => total + item.metrics.absentCount, 0)
  const people   = past.reduce((total, item) => total + item.metrics.peoplePresent, 0)
  const series   = [
    { key: 'registered', label: 'Înscrieri' },
    { key: 'present', label: 'Prezenți' },
  ] as const
  const valueOf  = (item: (typeof past)[number], key: (typeof series)[number]['key']) =>
    key === 'registered' ? item.metrics.activeCount : item.metrics.presentCount

  return (
    <WidgetCard
      actionHref={adminCollectionPath(COLLECTIONS.events)}
      actionLabel="Evenimente"
      eyebrow={formatRotaryYearLabel(getRotaryYearStart(now))}
      title="Evenimente"
    >
      <div className="dash-kpis">
        <KpiTile
          helper={`${formatNumber(past.length)} desfășurate`}
          label="Evenimente viitoare"
          value={formatNumber(upcoming.length)}
        />
        <KpiTile
          helper={`${formatNumber(present)} înscrieri onorate${META_SEPARATOR}${formatNumber(absent)} absențe`}
          label="Rată de prezență"
          value={`${percentage(present, present + absent)}%`}
        />
        <KpiTile
          helper="inclusiv însoțitori"
          label="Participanți anul acesta"
          value={formatNumber(people)}
        />
      </div>
      <div>
        <SectionTitle>Urmează</SectionTitle>
        <DataTable
          columns={[
            {
              header: 'Eveniment',
              key:    'name',
              render: (row) => <a href={adminCollectionPath(COLLECTIONS.events, row.event.id)}>{row.event.name}</a>,
            },
            {
              header:  'Când',
              key:     'when',
              numeric: true,
              render:  (row) =>
                row.startDate ? `${formatShortDate(row.startDate.toISOString())}${META_SEPARATOR}${row.daysUntil <= 0 ? 'acum' : `în ${formatNumber(row.daysUntil)} zile`}` : null,
            },
            {
              header: 'Ocupare',
              key:    'fill',
              render: (row) =>
                row.metrics.capacity > 0 ? (
                  <div style={{ display: 'grid', gap: 4, minWidth: 110 }}>
                    <span>
                      {row.metrics.occupancy}% <span className="dash-muted">({formatNumber(row.metrics.activePeople)}/{formatNumber(row.metrics.capacity)})</span>
                    </span>
                    <Meter
                      label={`Ocupare ${row.event.name}`}
                      tone={
                        row.metrics.occupancy >= FULL_PERCENT
                          ? 'good'
                          : row.metrics.occupancy < THRESHOLDS.eventLowFillPercent && row.daysUntil <= THRESHOLDS.eventSoonDays
                            ? 'critical'
                            : 'info'
                      }
                      value={row.metrics.occupancy}
                    />
                  </div>
                ) : (
                  `${formatNumber(row.metrics.activePeople)} înscriși`
                ),
            },
          ]}
          emptyLabel="Nu există evenimente programate."
          rowKey={(row) => row.event.id}
          rows={upcoming.slice(0, LIST_LIMITS.table)}
        />
      </div>
      {past.length > 0 ? (
        <div>
          <SectionTitle>Înscrieri și prezență la evenimentele trecute</SectionTitle>
          <Chart
            ariaLabel="Înscrieri comparate cu prezența, pe fiecare eveniment trecut"
            build={(tokens) => ({
              grid:   { bottom: 4, containLabel: true, left: 4, right: 8, top: 36 },
              legend: legend(tokens, series.map((entry) => entry.label)),
              series: series.map((entry, index) => ({
                barGap:      '8%',
                barMaxWidth: MARKS.barMaxWidth,
                data:        past.map((item) => valueOf(item, entry.key)),
                itemStyle:   { borderRadius: BAR_TOP_RADIUS, color: tokens.categorical[index] },
                name:        entry.label,
                type:        'bar',
              })),
              xAxis:  categoryAxis(tokens, past.map((item) => shorten(item.event.name))),
              yAxis:  valueAxis(tokens),
            })}
            height={CHART_HEIGHT}
            tooltips={series.map((entry) =>
              past.map(
                (item) =>
                  `${item.event.name}\n${entry.label}: ${formatNumber(valueOf(item, entry.key))}\nNo-show: ${item.metrics.noShowRate}%`,
              ),
            )}
            width={CHART_WIDTH}
          />
        </div>
      ) : null}
    </WidgetCard>
  )
}
