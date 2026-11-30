'use client'

import { Button } from '@/components/ui/button'
import { trackEventSignup, trackSignupFormOpen } from '@/lib/ga4/appEvents'
import type { Event } from '@/payload-types'
import { getContrastTextColor, isEventCompleted } from '@/utilities/eventDisplay'
import type { EventSlotAvailability } from '@/utilities/eventRegistration'
import {
  AGE_GROUP_ERROR,
  isAgeGroup,
  parseMoneyBani,
  type AgeGroup,
} from '@/utilities/eventPayment'
import { getEventSignupFieldColors, getEventThemeTextColor } from '@/utilities/eventTheme'
import {
  EVENT_FORM_FILE_BYTES,
  eventFormInputName,
  getEventSignupFileLimit,
  type EventSignupField,
} from '@/utilities/eventSignupForm'
import { CheckCircle2, Coins, Ticket, Users } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'

import { EventSignupQuestion, signupFieldClass, signupOptionClass } from './EventSignupFields'

type SignupFormProps = {
  accentColor: string
  backgroundColor: string
  backHref?: string
  cardColor: string
  event: SignupEvent
  mode?: 'card' | 'inline'
  signupHref?: string
  slotAvailability: EventSlotAvailability[]
}

type SignupEvent = Pick<
  Event,
  | 'capacity'
  | 'days'
  | 'donation'
  | 'id'
  | 'minimumConsumation'
  | 'name'
  | 'private'
  | 'registrationForm'
  | 'showParticipantsCount'
  | 'signupMessage'
> & {
  participantsCount: number
  totalDonation: number
}

export default function SignupForm({
  accentColor,
  backgroundColor,
  backHref,
  cardColor,
  event,
  mode = 'card',
  signupHref,
  slotAvailability,
}: SignupFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState('')
  const [selectedSlot, setSelectedSlot] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [minimumsAcknowledged, setMinimumsAcknowledged] = useState(false)
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>('')
  const [participantsCount, setParticipantsCount] = useState(event.participantsCount)
  const [guestCount, setGuestCount] = useState(0)
  const minimumLabels = useMemo(() => getMinimumLabels(event), [event])
  const hasMinimums = minimumLabels.length > 0
  const availableSlots = useMemo(
    () => slotAvailability.filter((slot) => slot.isAvailable),
    [slotAvailability],
  )
  const dayOptions = useMemo(
    () =>
      availableSlots.reduce<Array<{ dayId: string; dayLabel: string }>>((allDays, slot) => {
        if (allDays.some((day) => day.dayId === slot.dayId)) return allDays

        allDays.push({
          dayId: slot.dayId,
          dayLabel: slot.dayLabel,
        })

        return allDays
      }, []),
    [availableSlots],
  )
  const slotsForSelectedDay = useMemo(
    () => availableSlots.filter((slot) => slot.dayId === selectedDay),
    [availableSlots, selectedDay],
  )
  const eventHasEnded = isEventCompleted(event)
  const eventIsPrivate = Boolean(event.private)
  const hasConfiguredSlots = slotAvailability.length > 0
  const hasSlotsWithRemainingCapacity = slotAvailability.some((slot) => slot.remaining > 0)
  const hasOpenRegistrationSlots = slotAvailability.some((slot) => slot.isRegistrationOpen)
  const signupButtonLabel = getSignupButtonLabel({
    availableSlotsCount: availableSlots.length,
    eventHasEnded,
    eventIsPrivate,
    hasConfiguredSlots,
    hasOpenRegistrationSlots,
    hasSlotsWithRemainingCapacity,
  })
  const canRegister = !eventIsPrivate && availableSlots.length > 0 && !eventHasEnded

  useEffect(() => {
    setParticipantsCount(event.participantsCount)
  }, [event.participantsCount])

  useEffect(() => {
    setSelectedDay((currentDay) => {
      if (dayOptions.some((day) => day.dayId === currentDay)) return currentDay
      return dayOptions[0]?.dayId ?? ''
    })
  }, [dayOptions])

  useEffect(() => {
    setSelectedSlot((currentSlot) => {
      if (slotsForSelectedDay.some((slot) => slot.slotId === currentSlot)) return currentSlot
      return slotsForSelectedDay[0]?.slotId ?? ''
    })
  }, [slotsForSelectedDay])

  useEffect(() => {
    if (mode !== 'inline') return

    trackSignupFormOpen({
      eventId: event.id,
      eventName: event.name,
    })
  }, [event.id, event.name, mode])

  if (mode === 'card') {
    return (
      <section
        className="rounded-2xl border border-border p-5 text-card-foreground shadow-xl shadow-black/15"
        style={{ backgroundColor: cardColor, color: getContrastTextColor(cardColor) }}
      >
        <SignupIntro accentColor={accentColor} event={event} />

        {eventHasEnded && (
          <Participants
            accentColor={accentColor}
            backgroundColor={backgroundColor}
            event={event}
            participantsCount={participantsCount}
          />
        )}

        {event.signupMessage && (
          <p className="mt-5 rounded-lg bg-background/10 p-3 text-sm leading-6 opacity-75">
            {event.signupMessage}
          </p>
        )}

        {canRegister && signupHref ? (
          <Button
            asChild
            className="mt-4 w-full"
            style={{ backgroundColor: accentColor, color: getContrastTextColor(accentColor) }}
          >
            <Link
              href={signupHref}
              onClick={() =>
                trackSignupFormOpen({
                  eventId: event.id,
                  eventName: event.name,
                })
              }
            >
              {signupButtonLabel}
            </Link>
          </Button>
        ) : (
          <Button
            className="mt-4 w-full"
            disabled
            style={{ backgroundColor: accentColor, color: getContrastTextColor(accentColor) }}
          >
            {signupButtonLabel}
          </Button>
        )}
      </section>
    )
  }

  const registrationForm = event.registrationForm
  const customFields = registrationForm?.fields ?? []
  const isCustomForm = customFields.length > 0
  const groupSize = Number.isInteger(guestCount) && guestCount > 0 ? 1 + guestCount : 1
  const selectedSlotRemaining = slotsForSelectedDay.find(
    (slot) => slot.slotId === selectedSlot,
  )?.remaining
  const groupTooLarge =
    customFields.some((field) => field.blockType === 'eventGuests') &&
    selectedSlotRemaining !== undefined &&
    groupSize > selectedSlotRemaining
  const fieldColors = getEventSignupFieldColors(backgroundColor)
  const accentStyle = { backgroundColor: accentColor, color: getEventThemeTextColor(accentColor) }

  function renderIntervals(block?: Extract<EventSignupField, { blockType: 'eventInterval' }>) {
    return (
      <div className="min-w-0 space-y-4" key={block?.id ?? block?.blockType}>
        {block?.title && <h3 className="text-lg font-bold">{block.title}</h3>}
        {block?.description && (
          <p className="whitespace-pre-line text-sm leading-6">{block.description}</p>
        )}
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">{block?.dayLabel || 'Zi'}</legend>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
            {dayOptions.map((day) => (
              <button
                aria-pressed={selectedDay === day.dayId}
                className={`min-h-14 min-w-36 shrink-0 rounded-md border px-3 py-2 text-left text-sm font-semibold leading-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  selectedDay === day.dayId ? 'border-transparent shadow-md' : signupOptionClass
                }`}
                key={day.dayId}
                onClick={() => {
                  setSelectedDay(day.dayId)
                  setSelectedSlot(
                    availableSlots.find((slot) => slot.dayId === day.dayId)?.slotId ?? '',
                  )
                }}
                style={selectedDay === day.dayId ? accentStyle : undefined}
                type="button"
              >
                {day.dayLabel}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{block?.label || 'Interval'}</legend>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {slotsForSelectedDay.map((slot) => (
              <button
                aria-pressed={selectedSlot === slot.slotId}
                className={`rounded-md border px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  selectedSlot === slot.slotId ? 'border-transparent shadow-md' : signupOptionClass
                }`}
                key={slot.slotId}
                onClick={() => setSelectedSlot(slot.slotId)}
                style={selectedSlot === slot.slotId ? accentStyle : undefined}
                type="button"
              >
                <span className="block text-sm font-bold">{slot.slotLabel}</span>
                {slot.registrationCount >= slot.capacity / 2 ? (
                  <span className="mt-1 block text-xs opacity-75">
                    {slot.remaining} locuri rămase
                  </span>
                ) : 
                 <span className="mt-1 block text-xs opacity-75">
                   Locuri disponibile
                  </span>
                } 
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    )
  }

  return (
    <section
      className="min-w-0 rounded-2xl p-5 text-card-foreground shadow-xl shadow-black/15 md:p-6"
      style={
        {
          '--signup-field-bg': fieldColors.background,
          '--signup-field-fg': fieldColors.foreground,
          backgroundColor: cardColor,
          color: getEventThemeTextColor(cardColor),
        } as CSSProperties
      }
    >
      {eventHasEnded && (
        <Participants
          accentColor={accentColor}
          backgroundColor={backgroundColor}
          event={event}
          participantsCount={participantsCount}
        />
      )}

      {event.signupMessage && (
        <p className="mb-5 rounded-lg bg-background/10 p-3 text-sm leading-6 opacity-75">
          {event.signupMessage}
        </p>
      )}

      <div>
        {submitted ? (
          <div className="py-5 text-center">
            <CheckCircle2 aria-hidden className="mx-auto size-12" style={{ color: accentColor }} />
            <h3 className="mt-5 text-2xl font-bold">Înscriere confirmată</h3>
            <p className="mt-3 whitespace-pre-line text-sm leading-6 opacity-80">
              {registrationForm?.confirmationMessage ||
                'Te-ai înscris cu succes. Te așteptăm la eveniment.'}
            </p>
            {backHref && (
              <Button asChild className="mt-6 w-full">
                <Link href={backHref}>Înapoi la eveniment</Link>
              </Button>
            )}
          </div>
        ) : canRegister ? (
          <form
            aria-label={`Înscriere – ${event.name}`}
            className="flex flex-col gap-5"
            onSubmit={async (submitEvent) => {
              submitEvent.preventDefault()
              setIsSubmitting(true)
              setError(null)

              const form = submitEvent.currentTarget
              const formData = new FormData(form)

              if (!isCustomForm && !isAgeGroup(ageGroup)) {
                setError(AGE_GROUP_ERROR)
                setIsSubmitting(false)
                return
              }

              if (hasMinimums && !minimumsAcknowledged) {
                setError('Confirmă că ai luat la cunoștință minimele pentru acest eveniment.')
                setIsSubmitting(false)
                return
              }

              try {
                const details = isCustomForm
                  ? readCustomSignup(customFields, formData)
                  : {
                      values: {
                        ageGroup,
                        email: formData.get('email'),
                        name: formData.get('name'),
                        phone: formData.get('phone'),
                        questions: formData.get('questions'),
                      },
                      files: undefined,
                    }
                const bookedGuests = await register(
                  {
                    ...details.values,
                    day: selectedDay,
                    event: event.id,
                    minimumsAcknowledged: hasMinimums ? minimumsAcknowledged : undefined,
                    slot: selectedSlot,
                  },
                  details.files,
                )
                form.reset()
                setMinimumsAcknowledged(false)
                setAgeGroup('')
                setParticipantsCount(
                  (currentCount) => currentCount + 1 + (bookedGuests ?? groupSize - 1),
                )
                setSubmitted(true)
                trackEventSignup({
                  day: formData.get('day') as string,
                  eventId: event.id,
                  eventName: event.name,
                  slot: formData.get('slot') as string,
                })
              } catch (submitError) {
                setError(submitError instanceof Error ? submitError.message : 'Înscrierea a eșuat.')
              } finally {
                setIsSubmitting(false)
              }
            }}
          >
            <input name="day" readOnly required type="hidden" value={selectedDay} />
            <input name="slot" readOnly required type="hidden" value={selectedSlot} />

            {registrationForm?.title && (
              <h2 className="text-2xl font-bold">{registrationForm.title}</h2>
            )}
            {!customFields.some((field) => field.blockType === 'eventInterval') &&
              renderIntervals()}

            {isCustomForm ? (
              customFields.map((field) =>
                field.blockType === 'eventInterval' ? (
                  renderIntervals(field)
                ) : (
                  <EventSignupQuestion
                    field={field}
                    key={field.name}
                    onGuestCountChange={setGuestCount}
                  />
                ),
              )
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="flex flex-col gap-2">
                    <span className="text-sm font-semibold">Nume</span>
                    <input
                      className={`h-11 ${signupFieldClass}`}
                      name="name"
                      placeholder="Nume complet"
                      required
                      type="text"
                    />
                  </label>

                  <label className="flex flex-col gap-2">
                    <span className="text-sm font-semibold">Email</span>
                    <input
                      className={`h-11 ${signupFieldClass}`}
                      name="email"
                      placeholder="nume@exemplu.com"
                      required
                      type="email"
                    />
                  </label>

                  <label className="flex flex-col gap-2 md:col-span-2">
                    <span className="text-sm font-semibold">Telefon</span>
                    <input
                      className={`h-11 ${signupFieldClass}`}
                      name="phone"
                      placeholder="+40 700 000 000"
                      required
                      type="tel"
                    />
                  </label>
                </div>

                <fieldset className="min-w-0">
                  <legend className="mb-2 text-sm font-semibold">Categorie de vârstă *</legend>
                  <div className="flex flex-wrap gap-3">
                    {(
                      [
                        ['minor', 'Minor — sub 18 ani'],
                        ['adult', 'Major — 18+'],
                      ] as const
                    ).map(([value, label]) => (
                      <label
                        key={value}
                        className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm ${signupOptionClass}`}
                      >
                        <input
                          type="radio"
                          name="ageGroup"
                          value={value}
                          checked={ageGroup === value}
                          onChange={() => setAgeGroup(value)}
                          required
                          className="size-4 accent-current"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <label className="flex flex-col gap-2">
                  <span className="text-sm font-semibold">Întrebări</span>
                  <textarea
                    className={`min-h-24 py-2 ${signupFieldClass}`}
                    name="questions"
                    placeholder="Scrie aici orice întrebare pentru organizatori."
                  />
                </label>
              </>
            )}

            {hasMinimums && (
              <label
                className={`flex items-start gap-3 rounded-md border p-3 text-sm leading-6 ${signupOptionClass}`}
              >
                <input
                  checked={minimumsAcknowledged}
                  className="mt-1 size-4 shrink-0 accent-current"
                  name="minimumsAcknowledged"
                  onChange={(changeEvent) => setMinimumsAcknowledged(changeEvent.target.checked)}
                  required
                  type="checkbox"
                />
                <span>
                  Confirm că am luat la cunoștință{' '}
                  {formatMinimumsAcknowledgementText(minimumLabels)} pentru acest eveniment.
                </span>
              </label>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {groupTooLarge && (
              <p role="status" className="text-sm leading-6">
                Grupul are nevoie de {groupSize} locuri. Alege alt interval sau modifică numărul de
                însoțitori.
              </p>
            )}

            <div className="mt-2 flex flex-col gap-3 min-[375px]:flex-row">
              <Button
                className="flex-1"
                disabled={
                  isSubmitting ||
                  !selectedDay ||
                  !selectedSlot ||
                  groupTooLarge ||
                  (!isCustomForm && !ageGroup) ||
                  (hasMinimums && !minimumsAcknowledged)
                }
                style={accentStyle}
                type="submit"
              >
                {isSubmitting
                  ? 'Se trimite...'
                  : registrationForm?.submitLabel || 'Confirmă înscrierea'}
              </Button>
              {backHref && (
                <Button asChild variant="outline">
                  <Link href={backHref}>Anulează</Link>
                </Button>
              )}
            </div>
          </form>
        ) : (
          <div className="rounded-xl border border-border bg-background/25 p-5">
            <p className="text-base font-bold">{signupButtonLabel}</p>
            <p className="mt-2 text-sm leading-6 opacity-65">
              Formularul nu poate primi înscrieri în acest moment.
            </p>
            {backHref && (
              <Button asChild className="mt-4" variant="outline">
                <Link href={backHref}>Înapoi la eveniment</Link>
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

function SignupIntro({ accentColor, event }: { accentColor: string; event: SignupEvent }) {
  return (
    <div className="flex items-start gap-3">
      <div
        className="flex size-10 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: accentColor, color: getContrastTextColor(accentColor) }}
      >
        <Ticket aria-hidden className="size-5" />
      </div>
      <div>
        <p className="text-lg font-bold">Înscrieri {event.name}</p>
        <p className="mt-1 text-sm leading-5 opacity-60">
          Completează formularul cu ziua și intervalul dorit.
        </p>
      </div>
    </div>
  )
}

function getSignupButtonLabel(args: {
  availableSlotsCount: number
  eventHasEnded: boolean
  eventIsPrivate: boolean
  hasConfiguredSlots: boolean
  hasOpenRegistrationSlots: boolean
  hasSlotsWithRemainingCapacity: boolean
}) {
  if (args.eventIsPrivate) return 'Înscrierile sunt private'
  if (args.eventHasEnded) return 'Eveniment încheiat'
  if (args.availableSlotsCount > 0) return 'Înscrie-te acum'
  if (!args.hasConfiguredSlots) return 'Nu există intervale disponibile'
  if (!args.hasSlotsWithRemainingCapacity) return 'Nu mai sunt locuri disponibile'
  if (!args.hasOpenRegistrationSlots) return 'Înscrierile pentru intervale s-au închis'

  return 'Nu mai sunt intervale disponibile'
}

function readCustomSignup(fields: EventSignupField[], data: FormData) {
  const formValues: Record<string, string | boolean> = {}
  const files = new FormData()
  let totalFileSize = 0
  for (const field of fields) {
    if (field.blockType === 'eventInterval') continue

    const inputName = eventFormInputName(field.name)
    const answer = data.get(inputName)
    if (field.blockType === 'eventFile') {
      if (!answer || typeof answer === 'string' || !answer.name) continue
      if (answer.size > getEventSignupFileLimit(field)) {
        throw new Error(`${field.label}: Fișierul este prea mare.`)
      }
      totalFileSize += answer.size
      files.append(inputName, answer)
    } else if (field.blockType === 'eventCheckbox') {
      formValues[field.name] = answer !== null
    } else if (typeof answer === 'string') {
      formValues[field.name] = answer
    }
  }
  if (totalFileSize > EVENT_FORM_FILE_BYTES) {
    throw new Error('Fișierele unei înscrieri pot avea împreună cel mult 4 MB.')
  }

  return { values: { formValues }, files: files.keys().next().done ? undefined : files }
}

async function register(values: Record<string, unknown>, files?: FormData) {
  const jsonBody = JSON.stringify(values)
  if (files) files.set('_payload', jsonBody)
  const response = await fetch('/api/event-registrations', {
    body: files ?? jsonBody,
    headers: files ? undefined : { 'Content-Type': 'application/json' },
    method: 'POST',
  })
  const json = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(json?.errors?.[0]?.message ?? json?.message ?? 'Înscrierea a eșuat.')
  }
  return typeof json?.doc?.guests === 'number' ? json.doc.guests : undefined
}

function getMinimumLabels(event: Pick<Event, 'donation' | 'minimumConsumation'>) {
  const labels: string[] = []
  const donation = formatDonationMinimum(event.donation)
  const consumation = formatCurrencyMinimum(event.minimumConsumation)

  if (donation) labels.push(`donația minimă de ${donation} / persoană`)
  if (consumation) labels.push(`consumația minimă de ${consumation} / persoană`)

  return labels
}

function formatMinimumsAcknowledgementText(labels: string[]) {
  if (labels.length <= 1) return labels[0] ?? 'minimele'
  return `${labels.slice(0, -1).join(', ')} și ${labels.at(-1)}`
}

function formatDonationMinimum(value: Event['donation']) {
  if (typeof value !== 'string') return null

  const trimmed = value.trim()
  if (!trimmed) return null

  const bani = parseMoneyBani(trimmed)
  if (bani !== null) return formatCurrencyMinimum(bani / 100)

  const parsed = Number(trimmed)
  if (Number.isFinite(parsed)) return parsed > 0 ? `${trimmed} RON` : null

  return trimmed
}

function formatCurrencyMinimum(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? `${value.toLocaleString('ro-RO')} RON`
    : null
}

function Participants({
  accentColor,
  backgroundColor,
  event,
  participantsCount,
}: {
  accentColor: string
  backgroundColor: string
  event: SignupEvent
  participantsCount: number
}) {
  const capacity = event.capacity ?? 0
  const percentage = capacity > 0 ? Math.min((participantsCount / capacity) * 100, 100) : 0

  return (
    <div
      className="mt-5 rounded-xl p-4 flex flex-col gap-4"
      style={{ backgroundColor: backgroundColor, color: getContrastTextColor(backgroundColor) }}
    >
      {event.showParticipantsCount !== false && (
        <div>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 opacity-80">
              <Users aria-hidden className="size-4" />
              Participanți
            </span>
            <span className="font-bold text-xl">
              {participantsCount}
              {capacity > 0 && ` / ${capacity}`}
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-background/20">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ backgroundColor: accentColor, width: `${percentage}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-col justify-between text-sm">
        <span className="flex items-center gap-2 opacity-80">
          <Coins aria-hidden className="size-4" />
          Donații Strânse
        </span>
        <span className="font-bold text-xl text-right">{event.totalDonation} RON</span>
      </div>
    </div>
  )
}
