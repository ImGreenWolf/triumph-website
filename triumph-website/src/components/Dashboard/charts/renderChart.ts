import 'server-only'

import * as echarts from 'echarts'
import type { EChartsOption } from 'echarts'

import { CHART_FONT, CHART_MODES, CHART_TOKENS, MARKS, type ChartMode, type ChartTokens } from './theme'

export type ChartOptionBuilder = (tokens: ChartTokens) => EChartsOption

export type RenderedChart = Record<ChartMode, string>

const SVG_RENDERER = 'svg'

function baseOption(tokens: ChartTokens): EChartsOption {

  return {
    animation:       false,
    backgroundColor: 'transparent',
    textStyle:       { color: tokens.textSecondary, fontFamily: CHART_FONT, fontSize: MARKS.fontSize },
  }
}

/**
 * Renders the chart on the server as SVG, once per admin theme. Each mode is its
 * own selected set of steps, not an automatic flip of the light one.
 */
export function renderChart(build: ChartOptionBuilder, width: number, height: number): RenderedChart {

  const rendered = {} as RenderedChart

  CHART_MODES.forEach((mode) => {
    const tokens = CHART_TOKENS[mode]
    const chart  = echarts.init(null, null, { height, renderer: SVG_RENDERER, ssr: true, width })

    try {
      chart.setOption({ ...baseOption(tokens), ...build(tokens) })
      rendered[mode] = chart.renderToSVGString()
    } finally {
      chart.dispose()
    }
  })
  return rendered
}

/** Category axis with the recessive chrome every chart shares. */
export function categoryAxis(tokens: ChartTokens, data: string[]) {

  return {
    axisLabel: { color: tokens.textSecondary, hideOverlap: true },
    axisLine:  { lineStyle: { color: tokens.axis } },
    axisTick:  { show: false },
    data,
    type:      'category' as const,
  }
}

export function valueAxis(tokens: ChartTokens, options: { max?: number; percent?: boolean } = {}) {

  return {
    axisLabel: {
      color:     tokens.textSecondary,
      formatter: options.percent ? '{value}%' : undefined,
    },
    max:       options.max,
    min:       0,
    splitLine: { lineStyle: { color: tokens.grid, type: 'solid' as const, width: 1 } },
    splitNumber: 4,
    type:      'value' as const,
  }
}

export function legend(tokens: ChartTokens, data: string[]) {

  return {
    data,
    icon:          'roundRect',
    itemGap:       16,
    itemHeight:    8,
    itemWidth:     8,
    left:          0,
    textStyle:     { color: tokens.textSecondary },
    top:           0,
  }
}

/** Rounded data end on top of a bar (or the top segment of a stack), square at the baseline. */
export const BAR_TOP_RADIUS: [number, number, number, number] = [MARKS.barRadius, MARKS.barRadius, 0, 0]

/** Rounded data end on the right of a horizontal bar. */
export const BAR_END_RADIUS: [number, number, number, number] = [0, MARKS.barRadius, MARKS.barRadius, 0]
