/**
 * Chart tokens, one set per admin theme. Values follow the validated reference
 * palette of the dataviz method: categorical slots in fixed order, status colors
 * reserved for state, recessive hairline chrome, text in text inks only.
 */
export type ChartMode = 'light' | 'dark'

export type ChartTokens = {
  axis: string
  categorical: string[]
  grid: string
  muted: string
  neutral: string
  ordinal: string[]
  status: { critical: string; good: string; serious: string; warning: string }
  surface: string
  text: string
  textSecondary: string
}

export const CHART_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif'

export const CHART_TOKENS: Record<ChartMode, ChartTokens> = {
  dark: {
    axis:          '#474747',
    categorical:   ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
    grid:          '#303030',
    muted:         '#3a3a3a',
    neutral:       '#8a8a8a',
    ordinal:       ['#1757ac', '#2370cd', '#338ced', '#6aabf1', '#9dc8f7'],
    status:        { critical: '#dc3c3d', good: '#0aac23', serious: '#f18a59', warning: '#fbb315' },
    surface:       '#191919',
    text:          '#efefef',
    textSecondary: '#9c9c9c',
  },
  light: {
    axis:          '#c2c2c2',
    categorical:   ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
    grid:          '#e7e7e7',
    muted:         '#e7e7e7',
    neutral:       '#9c9c9c',
    ordinal:       ['#0f4a96', '#1b64be', '#257de0', '#519ced', '#84b9f3'],
    status:        { critical: '#dc3c3d', good: '#0aac23', serious: '#f18a59', warning: '#fbb315' },
    surface:       '#ffffff',
    text:          '#191919',
    textSecondary: '#666666',
  },
}

export const CHART_MODES: ChartMode[] = ['light', 'dark']

/** Mark specs: thin bars, 4px rounded data ends, 2px lines, 8px markers, 2px surface gaps. */
export const MARKS = {
  barMaxWidth:  24,
  barRadius:    4,
  gap:          2,
  lineWidth:    2,
  markerSize:   8,
  fontSize:     12,
} as const
