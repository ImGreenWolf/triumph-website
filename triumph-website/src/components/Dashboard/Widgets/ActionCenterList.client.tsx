'use client'

import { usePreferences } from '@payloadcms/ui'
import { useState } from 'react'

import { DISMISSED_ACTIONS_PREFERENCE } from '../constants'
import { StatusPill, type StatusTone } from './StatusPill'

export type ActionListItem = {
  count: number
  detail?: string
  href: string
  key: string
  label: string
  pill: { label: string; tone: StatusTone }
  signature: string
}

type Dismissed = Record<string, string>

const EMPTY_COUNT = 0

/**
 * The "needs attention" list. Dismissing hides an item for this user only, until its
 * situation changes (a new signature brings it back). Saved as a Payload preference.
 */
export function ActionCenterList(props: { initialDismissed: Dismissed; items: ActionListItem[] }) {

  const { setPreference }           = usePreferences()
  const [dismissed, setDismissed]   = useState<Dismissed>(props.initialDismissed)
  const [showHidden, setShowHidden] = useState(false)

  const isHidden = (item: ActionListItem) => dismissed[item.key] === item.signature
  const hidden   = props.items.filter(isHidden)
  const visible  = showHidden ? props.items : props.items.filter((item) => !isHidden(item))

  function save(next: Dismissed) {

    // Keep only items still on the list, so the preference never grows with stale keys.
    const pruned = Object.fromEntries(
      Object.entries(next).filter(([key]) => props.items.some((item) => item.key === key)),
    )

    setDismissed(pruned)
    void setPreference(DISMISSED_ACTIONS_PREFERENCE, { dismissed: pruned })
  }

  function dismiss(item: ActionListItem) {
    save({ ...dismissed, [item.key]: item.signature })
  }

  function restore(item: ActionListItem) {

    const next = { ...dismissed }

    delete next[item.key]
    save(next)
  }

  function restoreAll() {

    save({})
    setShowHidden(false)
  }

  return (
    <>
      {visible.length === 0 ? (
        <p className="dash-muted" style={{ margin: 0 }}>
          {props.items.length === 0
            ? 'Totul este la zi. Nimic nu necesită atenție acum.'
            : 'Ai ascuns toate notificările. Revin dacă situația se schimbă.'}
        </p>
      ) : (
        <ul className="dash-actions">
          {visible.map((item) => {
            const itemHidden = isHidden(item)

            return (
              <li className={`dash-action-row${itemHidden ? ' dash-action-row--hidden' : ''}`} key={item.key}>
                <a className="dash-action" href={item.href}>
                  <StatusPill label={item.pill.label} tone={item.pill.tone} />
                  <span className="dash-action__label">{item.label}</span>
                  <span className="dash-action__count">{item.count > EMPTY_COUNT ? item.count : ''}</span>
                  {item.detail ? <span className="dash-action__detail">{item.detail}</span> : null}
                </a>
                {itemHidden ? (
                  <button
                    aria-label={`Reafișează: ${item.label}`}
                    className="dash-action__dismiss"
                    onClick={() => restore(item)}
                    title="Reafișează"
                    type="button"
                  >
                    ↺
                  </button>
                ) : (
                  <button
                    aria-label={`Ascunde: ${item.label}`}
                    className="dash-action__dismiss"
                    onClick={() => dismiss(item)}
                    title="Ascunde până se schimbă situația"
                    type="button"
                  >
                    ×
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {hidden.length > EMPTY_COUNT ? (
        <div className="dash-actions__footer">
          <button className="dash-link-button" onClick={() => setShowHidden(!showHidden)} type="button">
            {showHidden ? 'Ascunde notificările ascunse' : `Arată ascunse (${hidden.length})`}
          </button>
          <button className="dash-link-button" onClick={restoreAll} type="button">
            Reafișează toate
          </button>
        </div>
      ) : null}
    </>
  )
}
