import type { ReactNode } from 'react'

import { Chart } from '../charts/Chart'
import { MARKS } from '../charts/theme'
import { EMPTY_PLACEHOLDER } from '../constants'

import '../dashboard.css'

import type { StatusTone } from './StatusPill'

export { StatusPill, type StatusTone } from './StatusPill'

const SPARKLINE_WIDTH  = 160
const SPARKLINE_HEIGHT = 36

/**
 * Signed change against a named period. Color follows direction and whether up is
 * good; `goodWhenUp: false` flips it for measures like debt.
 */
export function DeltaBadge(props: { goodWhenUp?: boolean; suffix?: string; value: number }) {

  const goodWhenUp = props.goodWhenUp ?? true
  const tone       =
    props.value === 0 ? 'flat' : props.value > 0 === goodWhenUp ? 'good' : 'bad'
  const sign       = props.value > 0 ? '+' : props.value < 0 ? '−' : '±'

  return (
    <span className={`dash-delta dash-delta--${tone}`}>
      {sign}
      {Math.abs(props.value)}
      {props.suffix ?? ''}
    </span>
  )
}

export function Sparkline(props: { label: string; values: number[] }) {

  if (props.values.length < 2)
    return null

  const lastIndex = props.values.length - 1

  return (
    <Chart
      ariaLabel={props.label}
      build={(tokens) => ({
        grid:   { bottom: 4, left: 4, right: 6, top: 6 },
        series: [
          {
            data:       props.values.map((value, index) => ({
              symbolSize: index === lastIndex ? MARKS.markerSize : 0,
              value,
            })),
            itemStyle:  { borderColor: tokens.surface, borderWidth: MARKS.gap, color: tokens.categorical[0] },
            lineStyle:  { cap: 'round', color: tokens.neutral, join: 'round', width: MARKS.lineWidth },
            showSymbol: true,
            symbol:     'circle',
            type:       'line',
          },
        ],
        xAxis:  { show: false, type: 'category' },
        yAxis:  { scale: true, show: false, type: 'value' },
      })}
      height={SPARKLINE_HEIGHT}
      width={SPARKLINE_WIDTH}
    />
  )
}

export function KpiTile(props: {
  delta?: ReactNode
  helper?: ReactNode
  label: string
  trend?: number[]
  value: ReactNode
}) {

  return (
    <div className="dash-kpi">
      <span className="dash-kpi__label">{props.label}</span>
      <span>
        <span className="dash-kpi__value">{props.value}</span>
        {props.delta}
      </span>
      {props.helper ? <span className="dash-kpi__helper">{props.helper}</span> : null}
      {props.trend ? <Sparkline label={props.label} values={props.trend} /> : null}
    </div>
  )
}

export function Meter(props: { label?: string; tone?: StatusTone; value: number }) {

  const width = Math.max(0, Math.min(100, props.value))

  return (
    <div
      aria-label={props.label}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={width}
      className="dash-meter"
      role="meter"
    >
      <div
        className={`dash-meter__fill${props.tone && props.tone !== 'info' ? ` dash-meter__fill--${props.tone}` : ''}`}
        style={{ width: `${width}%` }}
      />
    </div>
  )
}

export type TableColumn<Row> = {
  header: string
  key: string
  numeric?: boolean
  render: (row: Row) => ReactNode
}

export function DataTable<Row>(props: {
  columns: TableColumn<Row>[]
  emptyLabel: string
  rowKey: (row: Row) => string
  rows: Row[]
}) {

  if (props.rows.length === 0)
    return <p className="dash-muted" style={{ margin: 0 }}>{props.emptyLabel}</p>

  return (
    <table className="dash-table">
      <thead>
        <tr>
          {props.columns.map((column) => (
            <th className={column.numeric ? 'dash-num' : undefined} key={column.key} scope="col">
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.rows.map((row) => (
          <tr key={props.rowKey(row)}>
            {props.columns.map((column) => (
              <td className={column.numeric ? 'dash-num' : undefined} key={column.key}>
                {column.render(row) ?? EMPTY_PLACEHOLDER}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function SectionTitle(props: { children: ReactNode }) {
  return <h3 className="dash-section-title">{props.children}</h3>
}

export function EmptyState(props: { children: ReactNode }) {
  return <p className="dash-muted" style={{ margin: 0 }}>{props.children}</p>
}
