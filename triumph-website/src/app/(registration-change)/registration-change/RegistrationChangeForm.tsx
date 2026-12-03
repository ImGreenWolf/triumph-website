'use client'

import {
  EventIntervalPicker,
  useEventIntervalSelection,
} from '@/app/(frontend)/events/[slug]/EventIntervalPicker'
import { Button } from '@/components/ui/button'
import {
  REGISTRATION_CHANGE_API,
  type RegistrationChangeDetails,
} from '@/utilities/eventRegistrationChange'
import {
  eventSignupThemeDefaults,
  getEventSignupFieldColors,
  getEventThemeTextColor,
} from '@/utilities/eventTheme'
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'

type BookingSummary = Omit<RegistrationChangeDetails, 'options'>

async function changeRequest<T>(data: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(REGISTRATION_CHANGE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, token: window.location.hash.slice(1) }),
    signal,
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result)
    throw new Error(result?.message || 'Cererea nu a putut fi finalizată.')
  return result as T
}

export default function RegistrationChangeForm() {
  const [details, setDetails] = useState<RegistrationChangeDetails | null>(null)
  const [updated, setUpdated] = useState<BookingSummary | null>(null)
  const { selected, setChoice } = useEventIntervalSelection(details?.options ?? [])
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    void changeRequest<RegistrationChangeDetails>({ action: 'inspect' }, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return
        if (result.changePath && window.location.pathname !== result.changePath) {
          window.history.replaceState(null, '', `${result.changePath}${window.location.hash}`)
        }
        setDetails(result)
      },
      (failure: Error) => {
        if (!controller.signal.aborted) setError(failure.message)
      },
    )
    return () => controller.abort()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!details || !selected || pending) return
    setPending(true)
    setError('')
    try {
      setUpdated(
        await changeRequest<BookingSummary>({
          action: 'move',
          day: selected.day,
          slot: selected.slot,
          version: details.version,
        }),
      )
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Cererea nu a putut fi finalizată.')
      setChoice(null)
      await changeRequest<RegistrationChangeDetails>({ action: 'inspect' })
        .then(setDetails)
        .catch(() => {})
    } finally {
      setPending(false)
    }
  }

  const booking = updated ?? details
  const { accent, background, card } = booking?.theme ?? eventSignupThemeDefaults
  const fieldColors = getEventSignupFieldColors(background)
  const cardForeground = getEventThemeTextColor(card)
  const themeStyle = {
    '--background': background,
    '--foreground': getEventThemeTextColor(background),
    '--card': card,
    '--card-foreground': cardForeground,
    '--border': 'color-mix(in srgb, var(--card-foreground) 18%, transparent)',
    '--primary': accent,
    '--primary-foreground': getEventThemeTextColor(accent),
    '--ring': cardForeground,
    '--signup-field-bg': fieldColors.background,
    '--signup-field-fg': fieldColors.foreground,
  } as CSSProperties
  return (
    <main
      className="min-h-svh bg-background px-4 py-12 text-foreground sm:py-20"
      style={themeStyle}
    >
      <section className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-8">
        <h1 className="text-2xl font-bold">
          {updated ? 'Înscriere modificată' : 'Modifică înscrierea'}
        </h1>
        {booking && (
          <div className="mt-4 border-y border-border py-4">
            <h2 className="wrap-anywhere font-semibold">{booking.eventName}</h2>
            <p className="mt-1 text-sm">
              {booking.dayLabel} · {booking.slotLabel}
            </p>
            <p className="mt-1 text-sm">
              {booking.people} {booking.people === 1 ? 'loc rezervat' : 'locuri rezervate'}
            </p>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm">
            {error}
          </p>
        )}
        {!booking && !error && (
          <p className="mt-4 text-sm" role="status">
            Se încarcă înscrierea…
          </p>
        )}
        {updated ? (
          <a className="mt-5 inline-block text-sm font-semibold underline" href={updated.eventPath}>
            Înapoi la eveniment
          </a>
        ) : (
          details &&
          (details.options.length ? (
            <form onSubmit={submit} className="mt-5 space-y-4">
              <EventIntervalPicker
                disabled={pending}
                onSelect={setChoice}
                selected={selected}
                slots={details.options}
              />
              <Button type="submit" disabled={!selected || pending}>
                {pending ? 'Se salvează…' : 'Confirmă schimbarea'}
              </Button>
            </form>
          ) : (
            <p className="mt-4 text-sm">
              Momentan nu există alt interval disponibil pentru grupul tău.
            </p>
          ))
        )}
      </section>
    </main>
  )
}
