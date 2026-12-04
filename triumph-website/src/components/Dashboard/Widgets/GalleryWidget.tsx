import type { WidgetServerProps } from 'payload'

import { Chart } from '../charts/Chart'
import { BAR_TOP_RADIUS, categoryAxis, valueAxis } from '../charts/renderChart'
import { MARKS } from '../charts/theme'
import { adminCollectionPath, adminFilteredListPath, COLLECTIONS, FIELDS, GALLERY_STATUS, LIST_LIMITS, META_SEPARATOR, QUERY_OPERATORS } from '../constants'
import { getEventAnalytics } from '../data/events'
import { getGalleryAnalytics } from '../data/operations'
import { WidgetCard } from './shared'
import { DataTable, KpiTile, SectionTitle } from './ui'
import { formatNumber, formatShortDate } from './widgetUtils'

const CHART_WIDTH  = 560
const CHART_HEIGHT = 160

const monthFormatter = new Intl.DateTimeFormat('ro-RO', { month: 'short' })

export default async function GalleryWidget({ req }: WidgetServerProps) {

  const [gallery, events] = await Promise.all([getGalleryAnalytics(req.payload), getEventAnalytics(req.payload)])
  const uncovered         = events.filter((item) => item.isPast && !gallery.eventsWithPhotos.has(item.event.id))

  return (
    <WidgetCard
      actionHref={adminFilteredListPath(COLLECTIONS.galleryPhotos, {
        [FIELDS.status]: { [QUERY_OPERATORS.equals]: GALLERY_STATUS.pending },
      })}
      actionLabel="Verifică"
      eyebrow="Comunicare"
      title="Galerie"
    >
      <div className="dash-kpis">
        <KpiTile
          helper={gallery.oldestPendingDays !== null ? `cea mai veche: acum ${formatNumber(gallery.oldestPendingDays)} zile` : 'nimic de verificat'}
          label="În așteptare"
          value={formatNumber(gallery.pending.length)}
        />
        <KpiTile
          helper={`${formatNumber(gallery.total)} poze în total${META_SEPARATOR}${formatNumber(gallery.rejected)} respinse`}
          label="Aprobate anul acesta"
          value={formatNumber(gallery.approvedThisYear)}
        />
        <KpiTile
          helper="evenimente trecute fără poze aprobate"
          label="Fără acoperire foto"
          value={formatNumber(uncovered.length)}
        />
      </div>
      <Chart
        ariaLabel="Poze aprobate în fiecare lună"
        build={(tokens) => ({
          grid:   { bottom: 4, containLabel: true, left: 4, right: 8, top: 16 },
          series: [
            {
              barMaxWidth: MARKS.barMaxWidth,
              data:        gallery.approvedByMonth.map((month) => month.count),
              itemStyle:   { borderRadius: BAR_TOP_RADIUS, color: tokens.categorical[0] },
              type:        'bar',
            },
          ],
          xAxis:  categoryAxis(tokens, gallery.approvedByMonth.map((month) => monthFormatter.format(month.month))),
          yAxis:  { ...valueAxis(tokens), minInterval: 1 },
        })}
        height={CHART_HEIGHT}
        tooltips={[gallery.approvedByMonth.map((month) => `${monthFormatter.format(month.month)}: ${formatNumber(month.count)} poze aprobate`)]}
        width={CHART_WIDTH}
      />
      <div className="dash-split">
        <div>
          <SectionTitle>Cei mai activi fotografi</SectionTitle>
          <DataTable
            columns={[
              { header: 'Membru', key: 'name', render: (row) => row.name },
              { header: 'Poze', key: 'count', numeric: true, render: (row) => formatNumber(row.count) },
            ]}
            emptyLabel="Nicio poză aprobată anul acesta."
            rowKey={(row) => row.name}
            rows={gallery.contributors.slice(0, LIST_LIMITS.table)}
          />
        </div>
        <div>
          <SectionTitle>De completat</SectionTitle>
          <DataTable
            columns={[
              {
                header: 'Eveniment',
                key:    'name',
                render: (row) => <a href={adminCollectionPath(COLLECTIONS.events, row.event.id)}>{row.event.name}</a>,
              },
              {
                header:  'Data',
                key:     'date',
                numeric: true,
                render:  (row) => (row.startDate ? formatShortDate(row.startDate.toISOString()) : null),
              },
            ]}
            emptyLabel="Toate evenimentele au poze."
            rowKey={(row) => row.event.id}
            rows={uncovered.slice(-LIST_LIMITS.table).reverse()}
          />
        </div>
      </div>
    </WidgetCard>
  )
}
