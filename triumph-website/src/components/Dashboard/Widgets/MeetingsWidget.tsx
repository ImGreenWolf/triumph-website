import type { WidgetServerProps } from 'payload'

import {
  adminCollectionPath,
  adminCreatePath,
  COLLECTIONS,
  EMPTY_PLACEHOLDER,
  LIST_LIMITS,
  MEMBERS_CHECK_IN,
  META_SEPARATOR,
  THRESHOLDS,
} from '../constants'
import { getMeetingOperations } from '../data/operations'
import { getMeetingPoints, getPresenceOverview } from '../data/presence'
import { ActionList, WidgetCard } from './shared'
import { DataTable, DeltaBadge, KpiTile, StatusPill } from './ui'
import { formatDateTime, formatNumber, formatShortDate } from './widgetUtils'

const DECIMALS = 1

export default async function MeetingsWidget({ req }: WidgetServerProps) {

  const [operations, points, overview] = await Promise.all([
    getMeetingOperations(req.payload),
    getMeetingPoints(req.payload),
    getPresenceOverview(req.payload),
  ])
  const lastMeeting = points.at(-1)
  const next        = operations.nextMeeting

  return (
    <WidgetCard
      actionHref={adminCollectionPath(COLLECTIONS.meetings)}
      actionLabel="Administrează"
      eyebrow="Secretariat"
      title="Întâlniri"
    >
      <div className="dash-kpis">
        <KpiTile
          helper={next?.description || (operations.upcomingCount > 1 ? `${formatNumber(operations.upcomingCount)} programate` : undefined)}
          label="Următoarea întâlnire"
          value={next ? formatDateTime(next.meetingDate) : 'Neprogramată'}
        />
        <KpiTile
          delta={lastMeeting ? <DeltaBadge suffix=" pp" value={lastMeeting.rate - overview.attendanceRate} /> : undefined}
          helper={lastMeeting ? `${lastMeeting.label}${META_SEPARATOR}față de media de ${overview.attendanceRate}%` : undefined}
          label="Ultima întâlnire"
          value={lastMeeting ? `${lastMeeting.rate}%` : EMPTY_PLACEHOLDER}
        />
        <KpiTile
          helper={
            operations.averageTurnaroundDays !== null
              ? `răspuns în medie în ${operations.averageTurnaroundDays.toFixed(DECIMALS)} zile`
              : undefined
          }
          label="Motivări în așteptare"
          value={formatNumber(operations.pending.length)}
        />
      </div>
      <DataTable
        columns={[
          {
            header: 'Membru',
            key:    'member',
            render: (row) => (
              <a href={adminCollectionPath(COLLECTIONS.absenceMotivations, row.id)}>{row.memberName}</a>
            ),
          },
          {
            header: 'Întâlnire',
            key:    'meeting',
            render: (row) => (row.meetingDate ? formatShortDate(row.meetingDate) : null),
          },
          {
            header:  'Așteaptă',
            key:     'age',
            numeric: true,
            render:  (row) => (
              <StatusPill label={`${formatNumber(row.ageDays)} zile`} tone={row.ageDays > THRESHOLDS.meetingSoonDays ? 'critical' : 'warning'} />
            ),
          },
        ]}
        emptyLabel="Nu există motivări de verificat."
        rowKey={(row) => row.id}
        rows={operations.pending.slice(0, LIST_LIMITS.table)}
      />
      <ActionList
        items={[
          { href: adminCreatePath(COLLECTIONS.meetings), label: 'Creează întâlnire', meta: 'Înregistrare nouă' },
          { href: MEMBERS_CHECK_IN, label: 'Check-in membri', meta: 'Scanare cod' },
          { href: adminCollectionPath(COLLECTIONS.absenceMotivations), label: 'Toate motivările', meta: 'Istoric' },
        ]}
      />
    </WidgetCard>
  )
}
