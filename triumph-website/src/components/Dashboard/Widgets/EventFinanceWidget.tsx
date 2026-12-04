import type { WidgetServerProps } from 'payload'

import { formatRotaryYearLabel, getRotaryYearStart } from '@/utilities/rotaryYear'

import { Chart } from '../charts/Chart'
import { BAR_END_RADIUS, categoryAxis, valueAxis } from '../charts/renderChart'
import { MARKS } from '../charts/theme'
import { adminCollectionPath, COLLECTIONS, META_SEPARATOR } from '../constants'
import { getEventAnalytics, getEventFunds } from '../data/events'
import { WidgetCard } from './shared'
import { EmptyState, KpiTile, StatusPill } from './ui'
import { formatCurrency, formatNumber } from './widgetUtils'

const CHART_WIDTH = 520
const ROW_HEIGHT  = 32
const MAX_LABEL   = 28

function shorten(value: string) {
  return value.length > MAX_LABEL ? `${value.slice(0, MAX_LABEL - 1)}…` : value
}

export default async function EventFinanceWidget({ req }: WidgetServerProps) {

  const now     = new Date()
  const events  = (await getEventAnalytics(req.payload)).filter((item) => item.metrics.presentCount > 0 || item.closedTotal !== null)
  const rows    = events
    .map((item) => ({ funds: getEventFunds(item), item }))
    .sort((left, right) => left.funds - right.funds)
  const total   = rows.reduce((sum, row) => sum + row.funds, 0)
  const people  = events.reduce((sum, item) => sum + item.metrics.peoplePresent, 0)
  const donated = events.reduce((sum, item) => sum + item.metrics.funds, 0)
  const flagged = events.filter((item) => Math.abs(item.discrepancy) > 0)

  return (
    <WidgetCard
      actionHref={adminCollectionPath(COLLECTIONS.eventClosings)}
      actionLabel="Închideri"
      eyebrow={formatRotaryYearLabel(getRotaryYearStart(now))}
      title="Fonduri strânse"
    >
      <div className="dash-kpis">
        <KpiTile
          helper={`din ${formatNumber(rows.length)} evenimente`}
          label="Total strâns"
          value={formatCurrency(total)}
        />
        <KpiTile
          helper={`${formatNumber(people)} participanți prezenți`}
          label="Donație medie / persoană"
          value={formatCurrency(people ? donated / people : 0)}
        />
        <KpiTile
          helper={flagged.length > 0 ? flagged.map((item) => item.event.name).join(META_SEPARATOR) : 'toate închiderile corespund'}
          label="Diferențe la casă"
          value={
            flagged.length > 0 ? (
              <StatusPill label={formatCurrency(flagged.reduce((sum, item) => sum + item.discrepancy, 0))} tone="critical" />
            ) : (
              <StatusPill label="0" tone="good" />
            )
          }
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState>Niciun eveniment din acest an nu are încă încasări.</EmptyState>
      ) : (
        <Chart
          ariaLabel="Fonduri strânse pe fiecare eveniment"
          build={(tokens) => ({
            grid:   { bottom: 4, containLabel: true, left: 4, right: 72, top: 4 },
            series: [
              {
                barMaxWidth: MARKS.barMaxWidth - 6,
                data:        rows.map((row) => row.funds),
                itemStyle:   { borderRadius: BAR_END_RADIUS, color: tokens.categorical[0] },
                label:       {
                  color:     tokens.text,
                  formatter: (params: { value: unknown }) => formatCurrency(Number(params.value)),
                  position:  'right',
                  show:      true,
                },
                type:        'bar',
              },
            ],
            xAxis:  { ...valueAxis(tokens), show: false },
            yAxis:  { ...categoryAxis(tokens, rows.map((row) => shorten(row.item.event.name))), axisLine: { show: false } },
          })}
          height={Math.max(ROW_HEIGHT * 2, rows.length * ROW_HEIGHT + 8)}
          tooltips={[
            rows.map(
              (row) =>
                `${row.item.event.name}\n${formatCurrency(row.funds)}${row.item.closedTotal !== null ? ' (numărat la închidere)' : ' (din înscrieri)'}\n${formatNumber(row.item.metrics.peoplePresent)} prezenți`,
            ),
          ]}
          width={CHART_WIDTH}
        />
      )}
    </WidgetCard>
  )
}
