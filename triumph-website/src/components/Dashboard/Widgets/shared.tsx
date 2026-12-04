import type { CSSProperties, ReactNode } from 'react'

const colors = {
  accent: 'var(--theme-success-500, #2f855a)',
  border: 'var(--theme-elevation-150, #d9d9d9)',
  danger: 'var(--theme-error-500, #c92a2a)',
  muted: 'var(--theme-elevation-500, #6b7280)',
  panel: 'var(--theme-elevation-50, #f6f6f6)',
  text: 'var(--theme-text, #111827)',
  warning: 'var(--theme-warning-500, #b7791f)',
}

const cardStyle: CSSProperties = {
  border: `1px solid ${colors.border}`,
  borderRadius: 8,
  display: 'flex',
  flexDirection: 'column',
  gap: 18,
  height: '100%',
  padding: 20,
  justifyContent: 'flex-start'
}

const titleStyle: CSSProperties = {
  fontSize: 18,
  lineHeight: 1.25,
  margin: 0,
}

const eyebrowStyle: CSSProperties = {
  color: colors.muted,
  fontSize: 12,
  fontWeight: 600,
  margin: 0,
  textTransform: 'uppercase',
}

const actionStyle: CSSProperties = {
  alignItems: 'center',
  border: `1px solid ${colors.border}`,
  borderRadius: 6,
  color: colors.text,
  display: 'inline-flex',
  fontSize: 13,
  fontWeight: 600,
  minHeight: 32,
  padding: '0 10px',
  textDecoration: 'none',
}

export function WidgetCard(props: {
  actionHref?: string
  actionLabel?: string
  children: ReactNode
  eyebrow?: string
  title: string
}) {
  return (
    <section className="card" style={cardStyle}>
      <header
        style={{
          alignItems: 'flex-start',
          display: 'flex',
          gap: 12,
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'grid', gap: 4 }}>
          {props.eyebrow ? <p style={eyebrowStyle}>{props.eyebrow}</p> : null}
          <h2 style={titleStyle}>{props.title}</h2>
        </div>
        {props.actionHref && props.actionLabel ? (
          <a href={props.actionHref} style={actionStyle}>
            {props.actionLabel}
          </a>
        ) : null}
      </header>
      {props.children}
    </section>
  )
}

export function ActionList(props: {
  items: Array<{ href: string; label: string; meta?: string }>
}) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {props.items.map((item) => (
        <a
          href={item.href}
          key={item.href}
          style={{
            alignItems: 'center',
            border: `1px solid ${colors.border}`,
            borderRadius: 6,
            color: colors.text,
            display: 'flex',
            gap: 12,
            justifyContent: 'space-between',
            minHeight: 42,
            padding: '0 12px',
            textDecoration: 'none',
          }}
        >
          <span style={{ fontWeight: 600 }}>{item.label}</span>
          {item.meta ? (
            <span style={{ color: colors.muted, fontSize: 12 }}>{item.meta}</span>
          ) : null}
        </a>
      ))}
    </div>
  )
}
