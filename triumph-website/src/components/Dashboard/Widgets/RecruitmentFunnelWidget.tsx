import type { WidgetServerProps } from 'payload'

import { Chart } from '../charts/Chart'
import { BAR_END_RADIUS, categoryAxis, valueAxis } from '../charts/renderChart'
import { MARKS } from '../charts/theme'
import { adminCollectionPath, COLLECTIONS, META_SEPARATOR } from '../constants'
import { getRecruitmentAnalytics, type ScoreCriterion } from '../data/recruitment'
import { WidgetCard } from './shared'
import { DataTable, EmptyState, KpiTile, SectionTitle, StatusPill, type StatusTone } from './ui'
import { formatNumber, formatShortDate, percentage } from './widgetUtils'

const CHART_WIDTH  = 900
const ROW_HEIGHT   = 34
const MAX_SCORE    = 10
const DECIMALS     = 1

const SCORE_LABELS: Record<ScoreCriterion, string> = {
  comunicare: 'Comunicare',
  interact:   'Interact',
  leadership: 'Leadership',
  situatii:   'Situații',
  teamPlayer: 'Team player',
}

const STATE_LABELS: Record<string, { label: string; tone: StatusTone }> = {
  closed:       { label: 'Înscrieri închise', tone: 'info' },
  open:         { label: 'Înscrieri deschise', tone: 'good' },
  unconfigured: { label: 'Perioadă neconfigurată', tone: 'warning' },
  upcoming:     { label: 'Înscrierile urmează', tone: 'info' },
}

export default async function RecruitmentFunnelWidget({ req }: WidgetServerProps) {

  const analytics = await getRecruitmentAnalytics(req.payload)
  const { funnel, pending, status } = analytics
  const stages    = [
    { label: 'Formulare', value: funnel.forms },
    { label: 'Formular aprobat', value: funnel.passedForm },
    { label: 'Invitați', value: funnel.invited },
    { label: 'Intervievați', value: funnel.interviewed },
    { label: 'Acceptați', value: funnel.accepted },
  ]
  const stageRows = [...stages].reverse()
  const state     = STATE_LABELS[status.state] ?? STATE_LABELS.unconfigured
  const window    =
    status.startDate && status.endDate
      ? `${formatShortDate(status.startDate)} – ${formatShortDate(status.endDate)}`
      : undefined

  return (
    <WidgetCard
      actionHref={adminCollectionPath(COLLECTIONS.applications)}
      actionLabel="Aplicații"
      eyebrow="Recrutare"
      title="Recrutare"
    >
      <div className="dash-kpis">
        <KpiTile helper={window} label="Perioadă" value={<StatusPill label={state.label} tone={state.tone} />} />
        <KpiTile
          helper={`din ${formatNumber(funnel.forms)} formulare`}
          label="Rată de acceptare"
          value={`${percentage(funnel.accepted, funnel.forms)}%`}
        />
        <KpiTile
          helper={`${formatNumber(pending.formReview)} formulare${META_SEPARATOR}${formatNumber(pending.coordinatorReview)} la coordonatori${META_SEPARATOR}${formatNumber(pending.decision)} decizii`}
          label="În lucru"
          value={formatNumber(pending.formReview + pending.coordinatorReview + pending.decision)}
        />
      </div>
      {funnel.forms === 0 ? (
        <EmptyState>Nu există aplicații în acest an Rotary.</EmptyState>
      ) : (
        <Chart
          ariaLabel="Pâlnia de recrutare, de la formulare la acceptați"
          build={(tokens) => ({
            grid:   { bottom: 4, left: 120, right: 110, top: 4 },
            series: [
              {
                barMaxWidth: MARKS.barMaxWidth,
                data:        stageRows.map((stage, index) => ({
                  itemStyle: { color: tokens.ordinal[stageRows.length - 1 - index] },
                  value:     stage.value,
                })),
                itemStyle:   { borderRadius: BAR_END_RADIUS },
                label:       {
                  color:     tokens.text,
                  formatter: (params: { dataIndex: number }) => {
                    const stage = stageRows[params.dataIndex]

                    return `${formatNumber(stage.value)}  (${percentage(stage.value, funnel.forms)}%)`
                  },
                  position:  'right',
                  show:      true,
                },
                type:        'bar',
              },
            ],
            xAxis:  { ...valueAxis(tokens), show: false },
            yAxis:  { ...categoryAxis(tokens, stageRows.map((stage) => stage.label)), axisLine: { show: false } },
          })}
          height={stageRows.length * ROW_HEIGHT + 8}
          tooltips={[
            stageRows.map((stage, index) => {
              const previous = stageRows[index + 1]

              return previous
                ? `${stage.label}: ${formatNumber(stage.value)}\n${percentage(stage.value, previous.value)}% din etapa anterioară`
                : `${stage.label}: ${formatNumber(stage.value)}`
            }),
          ]}
          width={CHART_WIDTH}
        />
      )}
      <div className="dash-split">
        <div>
          <SectionTitle>Pe comisii</SectionTitle>
          <DataTable
            columns={[
              { header: 'Comisia', key: 'number', render: (row) => `Comisia ${row.number}` },
              { header: 'Candidați', key: 'assigned', numeric: true, render: (row) => formatNumber(row.assigned) },
              { header: 'Acceptați', key: 'accepted', numeric: true, render: (row) => formatNumber(row.accepted) },
              {
                header:  'Fără decizie',
                key:     'pending',
                numeric: true,
                render:  (row) =>
                  row.pendingDecision > 0 ? <StatusPill label={formatNumber(row.pendingDecision)} tone="warning" /> : '0',
              },
            ]}
            emptyLabel="Nu există comisii configurate."
            rowKey={(row) => row.id}
            rows={analytics.commissions}
          />
        </div>
        <div>
          <SectionTitle>Scor mediu la interviu</SectionTitle>
          <DataTable
            columns={[
              { header: 'Criteriu', key: 'criterion', render: (row) => SCORE_LABELS[row.key] },
              {
                header:  `din ${MAX_SCORE}`,
                key:     'average',
                numeric: true,
                render:  (row) => (row.average === null ? null : row.average.toFixed(DECIMALS)),
              },
            ]}
            emptyLabel="Nu există scoruri."
            rowKey={(row) => row.key}
            rows={analytics.scores}
          />
        </div>
      </div>
    </WidgetCard>
  )
}
