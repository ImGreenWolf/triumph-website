export type StatusTone = 'critical' | 'warning' | 'info' | 'good'

const STATUS_ICONS: Record<StatusTone, string> = {
  critical: '●',
  good:     '✓',
  info:     'i',
  warning:  '▲',
}

/** A status color never carries meaning alone: it always comes with an icon and a label. */
export function StatusPill(props: { label: string; tone: StatusTone }) {

  return (
    <span className={`dash-status dash-status--${props.tone}`}>
      <span aria-hidden>{STATUS_ICONS[props.tone]}</span>
      {props.label}
    </span>
  )
}
