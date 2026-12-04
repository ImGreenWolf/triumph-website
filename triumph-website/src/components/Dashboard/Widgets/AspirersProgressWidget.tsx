import type { WidgetServerProps } from 'payload'

import { adminCollectionPath, adminFilteredListPath, COLLECTIONS, FIELDS, MEMBER_ROLE, QUERY_OPERATORS, THRESHOLDS } from '../constants'
import { getAspirerProgress } from '../data/members'
import { WidgetCard } from './shared'
import { DataTable, KpiTile, Meter, StatusPill } from './ui'
import { formatNumber, percentage } from './widgetUtils'

export default async function AspirersProgressWidget({ req }: WidgetServerProps) {

  const aspirers   = await getAspirerProgress(req.payload)
  const onTrack    = aspirers.filter(
    (aspirer) => (aspirer.presence?.rate ?? 0) >= THRESHOLDS.riskAttendancePercent && (aspirer.dues?.overdueCount ?? 0) === 0,
  )
  const noCommission = aspirers.filter((aspirer) => aspirer.commission === null)

  return (
    <WidgetCard
      actionHref={adminFilteredListPath(COLLECTIONS.users, {
        [FIELDS.role]: { [QUERY_OPERATORS.equals]: MEMBER_ROLE.aspirer },
      })}
      actionLabel="Aspiranți"
      eyebrow="Integrare"
      title="Aspiranți"
    >
      <div className="dash-kpis">
        <KpiTile label="Aspiranți" value={formatNumber(aspirers.length)} />
        <KpiTile
          helper={`prezență ≥ ${THRESHOLDS.riskAttendancePercent}% și cotizații la zi`}
          label="Pe drumul cel bun"
          value={`${percentage(onTrack.length, aspirers.length)}%`}
        />
        <KpiTile label="Fără comisie" value={formatNumber(noCommission.length)} />
      </div>
      <DataTable
        columns={[
          {
            header: 'Aspirant',
            key:    'name',
            render: (row) => <a href={adminCollectionPath(COLLECTIONS.users, row.id)}>{row.name}</a>,
          },
          {
            header: 'Comisia',
            key:    'commission',
            render: (row) => (row.commission === null ? <StatusPill label="Nealocat" tone="warning" /> : `Comisia ${row.commission}`),
          },
          {
            header: 'Prezență',
            key:    'presence',
            render: (row) =>
              row.presence && row.presence.total > 0 ? (
                <div style={{ display: 'grid', gap: 4, minWidth: 90 }}>
                  <span>
                    {row.presence.rate}% <span className="dash-muted">({formatNumber(row.presence.present + row.presence.late)}/{formatNumber(row.presence.total)})</span>
                  </span>
                  <Meter
                    label={`Prezență ${row.name}`}
                    tone={row.presence.rate >= THRESHOLDS.riskAttendancePercent ? 'good' : 'critical'}
                    value={row.presence.rate}
                  />
                </div>
              ) : (
                <span className="dash-muted">nicio întâlnire încă</span>
              ),
          },
          {
            header:  'Cotizații',
            key:     'dues',
            numeric: true,
            render:  (row) =>
              !row.dues || row.dues.overdueCount === 0 ? (
                <StatusPill label="La zi" tone="good" />
              ) : (
                <StatusPill label={`${formatNumber(row.dues.overdueCount)} restante`} tone="critical" />
              ),
          },
          {
            header:  'Vechime',
            key:     'tenure',
            numeric: true,
            render:  (row) => `${formatNumber(row.daysSinceJoin)} zile`,
          },
        ]}
        emptyLabel="Nu există aspiranți în acest moment."
        rowKey={(row) => row.id}
        rows={aspirers}
      />
    </WidgetCard>
  )
}
