import { ChartHover } from './ChartHover.client'
import { renderChart, type ChartOptionBuilder } from './renderChart'
import { CHART_MODES } from './theme'

import '../dashboard.css'

/**
 * A server-rendered ECharts chart. Both theme variants ship as inline SVG and CSS
 * shows the one matching the admin theme; the hover layer is a small client island.
 */
export function Chart(props: {
  ariaLabel: string
  build: ChartOptionBuilder
  height: number
  tooltips?: string[][]
  width: number
}) {

  const rendered = renderChart(props.build, props.width, props.height)

  return (
    <ChartHover tooltips={props.tooltips ?? []}>
      {CHART_MODES.map((mode) => (
        <div
          aria-label={props.ariaLabel}
          className={`dash-chart__frame dash-chart__frame--${mode}`}
          dangerouslySetInnerHTML={{ __html: rendered[mode] }}
          data-chart-mode={mode}
          key={mode}
          role="img"
        />
      ))}
    </ChartHover>
  )
}
