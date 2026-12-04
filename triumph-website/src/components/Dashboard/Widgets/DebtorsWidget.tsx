import type { WidgetServerProps } from 'payload'

import { OVERDUE_DUE, OVERDUE_GRACE_MONTHS } from '@/utilities/memberDues'

import { Chart } from '../charts/Chart'
import { BAR_END_RADIUS, categoryAxis, valueAxis } from '../charts/renderChart'
import { MARKS } from '../charts/theme'
import { adminCollectionPath, adminCreatePath, COLLECTIONS, LIST_LIMITS, THRESHOLDS } from '../constants'
import { getDuesAnalytics, type AgingBucket } from '../data/dues'
import { WidgetCard } from './shared'
import { DataTable, StatusPill } from './ui'
import { formatCurrency, formatNumber } from './widgetUtils'

const CHART_WIDTH  = 560
const CHART_HEIGHT = 120

const BUCKET_LABELS: Record<AgingBucket['key'], string> = {
  few:  `2–${OVERDUE_GRACE_MONTHS - 1} luni`,
  many: `${OVERDUE_GRACE_MONTHS}+ luni`,
  one:  '1 lună',
}

export default async function DebtorsWidget({ req }: WidgetServerProps) {

  const analytics = await getDuesAnalytics(req.payload)
  const buckets   = [...analytics.buckets].reverse()

  return (
    <WidgetCard
      actionHref={adminCreatePath(COLLECTIONS.payments)}
      actionLabel="Adaugă plată"
      eyebrow="Trezorerie"
      title="Restanțieri"
    >
      <p className="dash-muted" style={{ margin: 0 }}>
        Vechimea datoriilor. De la a {OVERDUE_GRACE_MONTHS + 1}-a lună restantă cotizația devine {formatCurrency(OVERDUE_DUE)}.
      </p>
      <Chart
        ariaLabel="Membri restanțieri după numărul de luni restante"
        build={(tokens) => {
          const colors = [tokens.status.critical, tokens.status.serious, tokens.status.warning]

          return {
            grid:   { bottom: 4, containLabel: true, left: 4, right: 96, top: 4 },
            series: [
              {
                barMaxWidth: MARKS.barMaxWidth - 6,
                data:        buckets.map((bucket, index) => ({ itemStyle: { color: colors[index] }, value: bucket.members })),
                itemStyle:   { borderRadius: BAR_END_RADIUS },
                label:       {
                  color:     tokens.text,
                  formatter: (params: { dataIndex: number }) =>
                    `${formatNumber(buckets[params.dataIndex].members)} · ${formatCurrency(buckets[params.dataIndex].amount)}`,
                  position:  'right',
                  show:      true,
                },
                type:        'bar',
              },
            ],
            xAxis:  { ...valueAxis(tokens), minInterval: 1, show: false },
            yAxis:  { ...categoryAxis(tokens, buckets.map((bucket) => BUCKET_LABELS[bucket.key])), axisLine: { show: false } },
          }
        }}
        height={CHART_HEIGHT}
        tooltips={[buckets.map((bucket) => `${BUCKET_LABELS[bucket.key]} restante: ${formatNumber(bucket.members)} membri, ${formatCurrency(bucket.amount)}`)]}
        width={CHART_WIDTH}
      />
      <DataTable
        columns={[
          {
            header: 'Membru',
            key:    'name',
            render: (row) => <a href={adminCollectionPath(COLLECTIONS.users, row.memberId)}>{row.member.name || row.memberId}</a>,
          },
          {
            header:  'Luni restante',
            key:     'months',
            numeric: true,
            render:  (row) => (
              <StatusPill
                label={formatNumber(row.overdueCount)}
                tone={row.overdueCount > THRESHOLDS.criticalOverdueMonths ? 'critical' : 'warning'}
              />
            ),
          },
          {
            header:  'De plată',
            key:     'owed',
            numeric: true,
            render:  (row) => formatCurrency(row.totalOwed),
          },
        ]}
        emptyLabel="Niciun membru nu are cotizații restante."
        rowKey={(row) => row.memberId}
        rows={analytics.debtors.slice(0, LIST_LIMITS.ranking)}
      />
      {analytics.debtors.length > LIST_LIMITS.ranking ? (
        <a className="dash-muted" href={adminCollectionPath(COLLECTIONS.users)}>
          și încă {formatNumber(analytics.debtors.length - LIST_LIMITS.ranking)} membri restanțieri
        </a>
      ) : null}
    </WidgetCard>
  )
}
