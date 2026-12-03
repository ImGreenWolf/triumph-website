'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Copy, Link2 } from 'lucide-react'
import {
  getPromotionDateRange,
  normalizePromotionSource,
  promotionMedia,
  promotionRatio,
  sortPromotionRows,
  type PromotionLink,
  type PromotionMedium,
  type PromotionReport,
  type PromotionRow,
  type PromotionSetupIssue,
} from '@/utilities/eventPromotion'

const fieldClass =
  'h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm text-card-foreground placeholder:text-current/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current'
const secondaryButton =
  'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-card-foreground/5 focus-visible:outline-2 focus-visible:outline-offset-2'
const primaryButton =
  'inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card-foreground disabled:opacity-50'
const sectionClass =
  'min-w-0 rounded-2xl border border-border bg-card p-4 text-card-foreground sm:p-6'
const numbers = new Intl.NumberFormat('ro-RO')
const percents = new Intl.NumberFormat('ro-RO', { style: 'percent', maximumFractionDigits: 1 })
const updatedTime = new Intl.DateTimeFormat('ro-RO', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Europe/Bucharest',
})

type RequestState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T }

async function requestPromotion<T>(
  path: string,
  fallback: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(path, { ...options, cache: 'no-store' }).catch(() => null)
  const data = await response?.json().catch(() => null)
  if (!response?.ok || !data) throw new Error(data?.message || fallback)
  return data as T
}

function usePromotionData<T>(path: string | null, fallback: string) {
  const [generation, setGeneration] = useState(0)
  const cacheKey = path ? `${path}#${generation}` : null
  const [result, setResult] = useState<{ key: string; state: RequestState<T> } | null>(null)

  useEffect(() => {
    if (!path || !cacheKey) return
    const controller = new AbortController()
    void requestPromotion<T>(path, fallback, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted)
          setResult({ key: cacheKey, state: { status: 'ready', data } })
      },
      (error: Error) => {
        if (!controller.signal.aborted) {
          setResult({ key: cacheKey, state: { status: 'error', message: error.message } })
        }
      },
    )
    return () => controller.abort()
  }, [path, cacheKey, fallback])

  return {
    state: result && result.key === cacheKey ? result.state : ({ status: 'loading' } as const),
    reload: () => setGeneration((current) => current + 1),
  }
}

export function EventPromotionPanel({
  accentForeground,
  eventId,
  eventName,
}: {
  accentForeground: string
  eventId: string
  eventName: string
}) {
  return (
    <div className="space-y-5">
      <PromotionLinks accentForeground={accentForeground} eventId={eventId} campaign={eventName} />
      <PromotionAnalytics eventId={eventId} />
    </div>
  )
}

const linksPath = '/members/projects/promotion/links'
const linksError = 'Linkurile nu au putut fi încărcate.'
const reportError = 'Datele din Google Analytics sunt temporar indisponibile.'
const setupMessages: Record<PromotionSetupIssue, string> = {
  property_id:
    'Setează GA4_PROPERTY_ID cu ID-ul numeric din setările proprietății Google Analytics.',
  service_account:
    'Setează GA4_SERVICE_ACCOUNT_JSON cu fișierul JSON complet al contului de serviciu Google Cloud.',
  api_disabled:
    'Activează Google Analytics Data API în proiectul Google Cloud al contului de serviciu.',
  property_access:
    'În Google Analytics, acordă contului de serviciu rolul Viewer în secțiunea Property access management a proprietății.',
}

function PromotionLinks({
  accentForeground,
  eventId,
  campaign,
}: {
  accentForeground: string
  eventId: string
  campaign: string
}) {
  const links = usePromotionData<{ links: PromotionLink[] }>(
    `${linksPath}?${new URLSearchParams({ eventId })}`,
    linksError,
  )
  const [medium, setMedium] = useState<PromotionMedium>('instagram')
  const [source, setSource] = useState('')
  const [isSaving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [latest, setLatest] = useState<PromotionLink | null>(null)

  async function createLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    setError('')
    setNotice('')
    if (!normalizePromotionSource(source)) {
      setError('Introdu o sursă care conține litere sau cifre.')
      return
    }
    setSaving(true)
    try {
      const { link } = await requestPromotion<{ link: PromotionLink }>(
        linksPath,
        'Linkul nu a putut fi salvat.',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventId, source, medium }),
        },
      )
      setLatest(link)
      setSource('')
      setNotice('Link salvat.')
      links.reload()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Linkul nu a putut fi salvat.')
    } finally {
      setSaving(false)
    }
  }

  async function copyLink(link: PromotionLink) {
    try {
      await navigator.clipboard.writeText(link.url)
      setNotice('Link copiat.')
    } catch {
      setNotice('Selectează linkul afișat și copiază-l manual.')
    }
  }

  const saved = links.state.status === 'ready' ? links.state.data.links : []
  const visibleLinks = latest ? [latest, ...saved.filter((link) => link.id !== latest.id)] : saved

  return (
    <section aria-labelledby="promotion-links-title" className={sectionClass}>
      <h2 id="promotion-links-title" className="text-xl font-bold">
        Linkuri UTM
      </h2>
      <p className="mt-1 break-words text-sm">
        Campanie <strong>{campaign}</strong>
      </p>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-end"
        onSubmit={createLink}
      >
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
          Mediu
          <select
            className={fieldClass}
            value={medium}
            onChange={(event) => setMedium(event.target.value as PromotionMedium)}
          >
            {promotionMedia.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
          Sursă
          <input
            className={fieldClass}
            autoComplete="off"
            maxLength={80}
            placeholder="De exemplu, bio sau poster-liceu"
            required
            value={source}
            onChange={(event) => setSource(event.target.value)}
          />
        </label>
        <button
          className={primaryButton}
          disabled={isSaving}
          style={{ color: accentForeground }}
          type="submit"
        >
          {isSaving ? 'Se salvează…' : 'Creează link'}
        </button>
      </form>
      {error && (
        <p className="mt-3 text-sm font-medium" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-3 text-sm font-medium" role="status">
          {notice}
        </p>
      )}

      <div className="mt-5 border-t border-border pt-4">
        <h3 className="mb-2 text-sm font-bold">Linkuri salvate</h3>
        {links.state.status === 'loading' && visibleLinks.length === 0 && (
          <p role="status" className="text-sm">
            Se încarcă linkurile…
          </p>
        )}
        {links.state.status === 'error' && (
          <PromotionRetry message={links.state.message} onRetry={links.reload} />
        )}
        {links.state.status === 'ready' && visibleLinks.length === 0 && (
          <p className="text-sm">Linkurile create pentru acest eveniment vor apărea aici.</p>
        )}
        {visibleLinks.length > 0 && (
          <ul className="divide-y divide-border">
            {visibleLinks.map((link) => (
              <li
                key={link.id}
                className="flex flex-col gap-2 py-3 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">
                    {link.source} · {mediumLabel(link.medium)}
                  </p>
                  {link.campaign !== campaign && (
                    <p className="mt-0.5 break-words text-xs">{link.campaign}</p>
                  )}
                  <a
                    className="mt-1 inline-flex max-w-full items-start gap-1.5 text-xs underline underline-offset-2"
                    href={link.url}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <Link2 aria-hidden className="mt-0.5 size-3 shrink-0" />
                    <span className="min-w-0 break-all">{link.url}</span>
                  </a>
                </div>
                <button
                  className={`${secondaryButton} self-start sm:self-auto`}
                  onClick={() => void copyLink(link)}
                  type="button"
                  aria-label={`Copiază linkul pentru ${link.source}, ${mediumLabel(link.medium)}`}
                >
                  <Copy aria-hidden className="size-4" />
                  Copiază
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function mediumLabel(medium: string) {
  return promotionMedia.find(({ value }) => value === medium)?.label ?? attributionLabel(medium)
}

function attributionLabel(value: string) {
  if (value === '(not set)') return 'Neatribuit'
  if (value === '(other)') return 'Altele'
  return value
}

function PromotionRetry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm" role="alert">
        {message}
      </p>
      <button className={secondaryButton} onClick={onRetry} type="button">
        Reîncearcă
      </button>
    </div>
  )
}

function PromotionAnalytics({ eventId }: { eventId: string }) {
  const [range, setRange] = useState('30')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [customRange, setCustomRange] = useState<{ from: string; to: string } | null>(null)
  const [rangeError, setRangeError] = useState('')
  const params = new URLSearchParams({
    eventId,
    range,
    ...(range === 'custom' ? customRange : null),
  })
  const path =
    range === 'custom' && !customRange ? null : `/members/projects/promotion/report?${params}`
  const report = usePromotionData<PromotionReport>(path, reportError)

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!getPromotionDateRange(new URLSearchParams({ range, from, to }))) {
      setRangeError('Alege o perioadă validă.')
      return
    }
    setRangeError('')
    setCustomRange({ from, to })
  }

  return (
    <section aria-labelledby="promotion-report-title" className={sectionClass}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="promotion-report-title" className="text-xl font-bold">
          Rezultate din Google Analytics
        </h2>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Perioadă
          <select
            className={fieldClass}
            value={range}
            onChange={(event) => {
              setRange(event.target.value)
              setRangeError('')
            }}
          >
            <option value="7">Ultimele 7 zile</option>
            <option value="30">Ultimele 30 de zile</option>
            <option value="90">Ultimele 90 de zile</option>
            <option value="custom">Perioadă personalizată</option>
          </select>
        </label>
      </div>
      {range === 'custom' && (
        <form
          className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
          onSubmit={applyRange}
        >
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
            De la
            <input
              className={fieldClass}
              type="date"
              required
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
            Până la
            <input
              className={fieldClass}
              type="date"
              required
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
          <button type="submit" className={secondaryButton}>
            Aplică perioada
          </button>
          {rangeError && (
            <p className="text-sm sm:col-span-3" role="alert">
              {rangeError}
            </p>
          )}
        </form>
      )}
      <div className="mt-5">
        {!path ? (
          <p className="text-sm">Alege datele de început și de sfârșit.</p>
        ) : report.state.status === 'loading' ? (
          <p className="text-sm" role="status">
            Se încarcă raportul…
          </p>
        ) : report.state.status === 'error' ? (
          <PromotionRetry message={report.state.message} onRetry={report.reload} />
        ) : report.state.data.status === 'setup_required' ? (
          <div className="rounded-lg border border-border p-3 text-sm">
            <div role="status">
              <p>Raportul va fi disponibil după configurarea accesului la Google Analytics.</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {report.state.data.issues.map((issue) => (
                  <li key={issue}>{setupMessages[issue]}</li>
                ))}
              </ul>
            </div>
            <button type="button" className={`${secondaryButton} mt-3`} onClick={report.reload}>
              Reîncearcă
            </button>
          </div>
        ) : (
          <PromotionResults
            report={report.state.data}
            period={
              range === 'custom' && customRange
                ? `${customRange.from} – ${customRange.to}`
                : undefined
            }
          />
        )}
      </div>
    </section>
  )
}

type Grouping = 'pair' | 'source' | 'medium'

function groupedRows(rows: PromotionRow[], grouping: Grouping) {
  if (grouping === 'pair') return rows
  const grouped = new Map<string, PromotionRow>()
  for (const row of rows) {
    const key = row[grouping]
    const existing = grouped.get(key)
    if (existing) {
      existing.visits += row.visits
      existing.views += row.views
      existing.signups += row.signups
    } else {
      grouped.set(key, { ...row, [grouping === 'source' ? 'medium' : 'source']: '' })
    }
  }
  return sortPromotionRows([...grouped.values()])
}

function percent(count: number, total: number) {
  const fraction = promotionRatio(count, total)
  return fraction == null ? '—' : percents.format(fraction)
}

const pieColors = ['#1975cb', '#c96329', '#248471', '#8457b3', '#ae820d', '#b34b75']
const pieLegendRow =
  'grid min-h-11 w-full min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2.5 px-2 text-left text-sm'

function CampaignViewsPie({ rows }: { rows: PromotionRow[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const ranked = rows.filter((row) => row.views > 0).sort((a, b) => b.views - a.views)
  const total = ranked.reduce((sum, row) => sum + row.views, 0)
  if (!total) {
    return <p className="mb-5 text-sm">Nu există vizualizări UTM pentru perioada selectată.</p>
  }

  const slices = ranked.slice(0, pieColors.length).map((row, index) => ({
    id: JSON.stringify([row.source, row.medium]),
    label: [row.source && attributionLabel(row.source), row.medium && mediumLabel(row.medium)]
      .filter(Boolean)
      .join(' · '),
    views: row.views,
    color: pieColors[index],
  }))
  const remainingViews = ranked.slice(pieColors.length).reduce((sum, row) => sum + row.views, 0)
  if (remainingViews) {
    slices.push({ id: 'other', label: 'Alte grupuri UTM', views: remainingViews, color: '#728096' })
  }

  const stops: string[] = []
  let cumulativeViews = 0
  for (const { id, color, views } of slices) {
    const start = (cumulativeViews / total) * 100
    cumulativeViews += views
    const end = (cumulativeViews / total) * 100
    const fill =
      selectedId && selectedId !== id ? `color-mix(in srgb, ${color} 24%, var(--card))` : color
    stops.push(`${fill} ${start}% ${end}%`)
  }

  return (
    <figure
      aria-labelledby="promotion-views-pie-title"
      className="mb-5 border-y border-border py-5"
    >
      <figcaption className="mb-4">
        <h4 id="promotion-views-pie-title" className="text-sm font-bold">
          Vizualizări din linkuri UTM
        </h4>
        <p className="mt-1 text-sm">
          {numbers.format(total)} {total === 1 ? 'vizualizare atribuită' : 'vizualizări atribuite'}{' '}
          campaniei
        </p>
      </figcaption>
      <div className="grid items-center gap-4 sm:grid-cols-[11rem_minmax(0,28rem)] sm:gap-6">
        <div
          aria-hidden="true"
          className="mx-auto aspect-square w-full max-w-44 rounded-full"
          style={{
            background:
              slices.length === 1 ? slices[0].color : `conic-gradient(${stops.join(', ')})`,
          }}
        />
        <ul className="min-w-0 divide-y divide-border">
          {slices.map(({ id, label, views, color }) => {
            const selected = id === selectedId
            const entries = (
              <>
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="wrap-anywhere">{label}</span>
                <span className="tabular-nums">{numbers.format(views)}</span>
                <span className="min-w-14 text-right font-semibold tabular-nums">
                  {views / total < 0.001 ? `<${percents.format(0.001)}` : percent(views, total)}
                </span>
              </>
            )
            return (
              <li key={id}>
                {slices.length > 1 ? (
                  <button
                    aria-pressed={selected}
                    className={`${pieLegendRow} rounded-md hover:bg-card-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:bg-card-foreground/10`}
                    onClick={() => setSelectedId((current) => (current === id ? null : id))}
                    type="button"
                  >
                    {entries}
                  </button>
                ) : (
                  <div className={pieLegendRow}>{entries}</div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </figure>
  )
}

function PromotionResults({
  report,
  period,
}: {
  report: Extract<PromotionReport, { status: 'ready' }>
  period?: string
}) {
  const [grouping, setGrouping] = useState<Grouping>('pair')
  const { totals } = report
  const metrics = [
    { title: 'Vizite', value: numbers.format(totals.visits) },
    { title: 'Vizualizări', value: numbers.format(totals.views) },
    { title: 'Înscrieri', value: numbers.format(totals.signups) },
    { title: 'Rată de înscriere', value: percent(totals.signups, totals.visits) },
  ]
  const rows = groupedRows(report.rows, grouping)

  return (
    <>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-border py-3.5 sm:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.title}>
            <dt className="text-sm">{metric.title}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{metric.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-5">
        Rata de înscriere = înscrieri înregistrate în GA4 ÷ vizite. Actualizat la{' '}
        {updatedTime.format(new Date(report.fetchedAt))}.
        {period && <> Perioada raportului {period}.</>}
      </p>
      {report.partial && (
        <p className="mt-3 text-sm" role="status">
          Unele rezultate pot lipsi din raport din cauza limitelor GA4.
        </p>
      )}
      {rows.length ? (
        <>
          <div className="mb-3 mt-6 flex flex-wrap items-end justify-between gap-3">
            <h3 className="font-bold">Rezultate campanie</h3>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Grupare
              <select
                className={fieldClass}
                value={grouping}
                onChange={(event) => setGrouping(event.target.value as Grouping)}
              >
                <option value="pair">Sursă și mediu</option>
                <option value="source">Sursă</option>
                <option value="medium">Mediu</option>
              </select>
            </label>
          </div>
          <CampaignViewsPie key={grouping} rows={rows} />
          <p className="mb-2 text-sm">
            Ponderile din tabel sunt raportate la totalurile evenimentului.
          </p>
          <p className="mb-2 text-xs sm:hidden">Glisează tabelul pentru toate coloanele.</p>
          <div
            aria-label="Rezultate campanie"
            className="overflow-x-auto rounded-lg border border-border focus-visible:outline-2"
            role="region"
            tabIndex={0}
          >
            <table className="w-full min-w-[35rem] text-left text-sm">
              <thead className="border-b border-border bg-card-foreground/5">
                <tr>
                  {grouping !== 'medium' && (
                    <th className="px-3 py-2.5" scope="col">
                      Sursă
                    </th>
                  )}
                  {grouping !== 'source' && (
                    <th className="px-3 py-2.5" scope="col">
                      Mediu
                    </th>
                  )}
                  <th className="px-3 py-2.5 text-right" scope="col">
                    Vizite
                  </th>
                  <th className="px-3 py-2.5 text-right" scope="col">
                    Vizualizări
                  </th>
                  <th className="px-3 py-2.5 text-right" scope="col">
                    Înscrieri
                  </th>
                  <th className="px-3 py-2.5 text-right" scope="col">
                    Rată de înscriere
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={JSON.stringify([row.source, row.medium])}>
                    {grouping !== 'medium' && (
                      <td className="min-w-28 max-w-56 break-words px-3 py-2.5 font-semibold">
                        {attributionLabel(row.source)}
                      </td>
                    )}
                    {grouping !== 'source' && (
                      <td className="max-w-40 break-words px-3 py-2.5">
                        {mediumLabel(row.medium)}
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {numbers.format(row.visits)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {numbers.format(row.views)}
                      <span className="block text-xs">{percent(row.views, totals.views)}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {numbers.format(row.signups)}
                      <span className="block text-xs">{percent(row.signups, totals.signups)}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                      {percent(row.signups, row.visits)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="mt-5 text-sm">
          Nu există trafic atribuit campaniei pentru perioada selectată.
        </p>
      )}
    </>
  )
}
