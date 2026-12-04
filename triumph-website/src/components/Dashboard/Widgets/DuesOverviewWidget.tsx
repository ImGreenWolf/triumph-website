import type { WidgetServerProps } from 'payload'

import { formatRotaryYearLabel, getRotaryYearStart } from '@/utilities/rotaryYear'

import { Chart } from '../charts/Chart'
import { BAR_TOP_RADIUS, categoryAxis, legend, valueAxis } from '../charts/renderChart'
import { MARKS } from '../charts/theme'
import { adminCollectionPath, COLLECTIONS, META_SEPARATOR } from '../constants'
import { getDuesAnalytics, type DuesMonth } from '../data/dues'
import { WidgetCard } from './shared'
import { EmptyState, KpiTile, Meter } from './ui'
import { formatCurrency, formatNumber } from './widgetUtils'

const CHART_WIDTH  = 900
const CHART_HEIGHT = 320
const GOOD_RATE    = 80
const WARNING_RATE = 60

const monthFormatter = new Intl.DateTimeFormat('ro-RO', { month: 'short', year: '2-digit' })

const SERIES = [
  { key: 'paid', label: 'Plătite' },
  { key: 'waived', label: 'Scutite' },
  { key: 'open', label: 'Luna curentă, neplătite' },
  { key: 'overdue', label: 'Restante' },
] as const

function seriesValue(month: DuesMonth, key: (typeof SERIES)[number]['key']) {

  if (key === 'open')
    return Math.max(0, month.expected - month.paid - month.waived - month.overdue)
  return month[key]
}

export default async function DuesOverviewWidget({ req }: WidgetServerProps) {

  const now       = new Date()
  const analytics = await getDuesAnalytics(req.payload)
  const { summary } = analytics
  const rateTone  =
    analytics.collectionRate >= GOOD_RATE ? 'good' : analytics.collectionRate >= WARNING_RATE ? 'warning' : 'critical'
  const tooltips  = SERIES.map((series) =>
    analytics.months.map((month) => {
      const value = seriesValue(month, series.key)

      return `${monthFormatter.format(month.month)}\n${series.label}: ${formatNumber(value)} din ${formatNumber(month.expected)}${
        series.key === 'paid' ? `\nÎncasat: ${formatCurrency(month.paidAmount)}` : ''
      }`
    }),
  )

  return (
    <WidgetCard
      actionHref={adminCollectionPath(COLLECTIONS.payments)}
      actionLabel="Plăți"
      eyebrow={formatRotaryYearLabel(getRotaryYearStart(now))}
      title="Cotizații"
    >
      <div className="dash-kpis">
        <KpiTile
          helper={<Meter label="Rată de colectare" tone={rateTone} value={analytics.collectionRate} />}
          label="Rată de colectare"
          value={`${analytics.collectionRate}%`}
        />
        <KpiTile
          helper={`${formatNumber(summary.totalPaidCount)} cotizații${META_SEPARATOR}${formatNumber(summary.totalWaivedCount)} scutite`}
          label="Încasat anul acesta"
          value={formatCurrency(summary.totalPaid)}
        />
        <KpiTile
          helper={`${formatNumber(analytics.debtors.length)} membri${META_SEPARATOR}${formatNumber(summary.totalOverdueCount)} luni restante`}
          label="De recuperat"
          value={formatCurrency(summary.totalOwed)}
        />
        <KpiTile
          helper={`${formatNumber(analytics.remainingMonths)} luni rămase${META_SEPARATOR}${formatNumber(analytics.payingMembers)} membri cotizanți`}
          label="Potențial până la final de an"
          value={formatCurrency(analytics.projectedRemaining + summary.totalOwed)}
        />
      </div>
      {analytics.months.length === 0 ? (
        <EmptyState>Nu există încă luni de cotizație în acest an Rotary.</EmptyState>
      ) : (
        <Chart
          ariaLabel="Situația cotizațiilor pe fiecare lună"
          build={(tokens) => {
            const colors = [tokens.status.good, tokens.neutral, tokens.status.warning, tokens.status.critical]

            return {
              grid:   { bottom: 4, containLabel: true, left: 4, right: 8, top: 36 },
              legend: legend(tokens, SERIES.map((series) => series.label)),
              series: SERIES.map((series, index) => ({
                barMaxWidth: MARKS.barMaxWidth,
                data:        analytics.months.map((month) => seriesValue(month, series.key)),
                itemStyle:   {
                  borderColor:  tokens.surface,
                  borderRadius: index === SERIES.length - 1 ? BAR_TOP_RADIUS : 0,
                  borderWidth:  MARKS.gap / 2,
                  color:        colors[index],
                },
                name:        series.label,
                stack:       'dues',
                type:        'bar',
              })),
              xAxis:  categoryAxis(tokens, analytics.months.map((month) => monthFormatter.format(month.month))),
              yAxis:  { ...valueAxis(tokens), minInterval: 1 },
            }
          }}
          height={CHART_HEIGHT}
          tooltips={tooltips}
          width={CHART_WIDTH}
        />
      )}
    </WidgetCard>
  )
}
