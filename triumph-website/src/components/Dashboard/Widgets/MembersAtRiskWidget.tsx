import type { WidgetServerProps } from 'payload'

import { adminCollectionPath, COLLECTIONS, LIST_LIMITS, THRESHOLDS } from '../constants'
import { getMemberPresenceStats, type MemberPresenceStats } from '../data/presence'
import { WidgetCard } from './shared'
import { DataTable, Meter, StatusPill } from './ui'
import { formatNumber, formatShortDate } from './widgetUtils'

/** Members need at least two finished meetings before a rate says anything. */
const MIN_MEETINGS = 2

function isAtRisk(entry: MemberPresenceStats) {

  return (
    entry.total >= MIN_MEETINGS &&
    (entry.rate < THRESHOLDS.riskAttendancePercent || entry.consecutiveAbsences >= MIN_MEETINGS)
  )
}

export default async function MembersAtRiskWidget({ req }: WidgetServerProps) {

  const stats   = await getMemberPresenceStats(req.payload)
  const atRisk  = stats
    .filter(isAtRisk)
    .sort((left, right) => right.consecutiveAbsences - left.consecutiveAbsences || left.rate - right.rate)
  const tracked = stats.filter((entry) => entry.total >= MIN_MEETINGS).length

  return (
    <WidgetCard
      actionHref={adminCollectionPath(COLLECTIONS.attendance)}
      actionLabel="Prezențe"
      eyebrow="Retenție"
      title="Membri în risc"
    >
      <p className="dash-muted" style={{ margin: 0 }}>
        {formatNumber(atRisk.length)} din {formatNumber(tracked)} membri au prezența sub {THRESHOLDS.riskAttendancePercent}% sau
        cel puțin {MIN_MEETINGS} absențe nemotivate la rând.
      </p>
      <DataTable
        columns={[
          {
            header: 'Membru',
            key:    'name',
            render: (row) => <a href={adminCollectionPath(COLLECTIONS.users, row.memberId)}>{row.name}</a>,
          },
          {
            header: 'Prezență',
            key:    'rate',
            render: (row) => (
              <div style={{ display: 'grid', gap: 4, minWidth: 90 }}>
                <span>
                  {row.rate}% <span className="dash-muted">({formatNumber(row.present + row.late)}/{formatNumber(row.total)})</span>
                </span>
                <Meter label={`Prezență ${row.name}`} tone={row.rate < THRESHOLDS.riskAttendancePercent ? 'critical' : 'warning'} value={row.rate} />
              </div>
            ),
          },
          {
            header:  'La rând',
            key:     'streak',
            numeric: true,
            render:  (row) =>
              row.consecutiveAbsences >= THRESHOLDS.consecutiveAbsences ? (
                <StatusPill label={formatNumber(row.consecutiveAbsences)} tone="critical" />
              ) : (
                formatNumber(row.consecutiveAbsences)
              ),
          },
          {
            header:  'Ultima prezență',
            key:     'last',
            numeric: true,
            render:  (row) => (row.lastPresentAt ? formatShortDate(row.lastPresentAt) : 'niciodată'),
          },
        ]}
        emptyLabel="Niciun membru nu este în risc. Prezența este bună."
        rowKey={(row) => row.memberId}
        rows={atRisk.slice(0, LIST_LIMITS.ranking * 2)}
      />
    </WidgetCard>
  )
}
