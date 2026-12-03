'use client'

import type { EventIntervalOption } from '@/utilities/eventRegistration'
import type { EventSignupField } from '@/utilities/eventSignupForm'
import { useState, type CSSProperties } from 'react'
import { signupOptionClass } from './EventSignupFields'

export function useEventIntervalSelection(slots: EventIntervalOption[]) {
  const [choice, setChoice] = useState<Pick<EventIntervalOption, 'day' | 'slot'> | null>(null)
  const selected =
    slots.find((slot) => slot.day === choice?.day && slot.slot === choice?.slot) ??
    slots.find((slot) => slot.day === choice?.day) ??
    slots[0]
  return { selected, setChoice }
}

export function EventIntervalPicker({
  slots,
  selected,
  onSelect,
  selectedStyle,
  block,
  disabled,
}: {
  slots: EventIntervalOption[]
  selected: EventIntervalOption | undefined
  onSelect: (slot: EventIntervalOption) => void
  selectedStyle?: CSSProperties
  block?: Extract<EventSignupField, { blockType: 'eventInterval' }>
  disabled?: boolean
}) {
  const firstSlotByDay = new Map<string, EventIntervalOption>()
  for (const slot of slots) {
    if (!firstSlotByDay.has(slot.day)) firstSlotByDay.set(slot.day, slot)
  }
  const selectedClass = `border-transparent shadow-md${selectedStyle ? '' : ' bg-primary text-primary-foreground'}`

  return (
    <div className="min-w-0 space-y-4">
      {block?.title && <h3 className="text-lg font-bold">{block.title}</h3>}
      {block?.description && (
        <p className="whitespace-pre-line text-sm leading-6">{block.description}</p>
      )}
      <fieldset className="min-w-0" disabled={disabled}>
        <legend className="mb-2 text-sm font-semibold">{block?.dayLabel || 'Zi'}</legend>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
          {[...firstSlotByDay.values()].map((slot) => {
            const active = selected?.day === slot.day
            return (
              <button
                aria-pressed={active}
                className={`min-h-14 min-w-36 shrink-0 rounded-md border px-3 py-2 text-left text-sm font-semibold leading-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${active ? selectedClass : signupOptionClass}`}
                key={slot.day}
                onClick={() => onSelect(slot)}
                style={active ? selectedStyle : undefined}
                type="button"
              >
                {slot.dayLabel}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset disabled={disabled}>
        <legend className="mb-2 text-sm font-semibold">{block?.label || 'Interval'}</legend>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {slots
            .filter((slot) => slot.day === selected?.day)
            .map((slot) => {
              const active = selected?.slot === slot.slot
              return (
                <button
                  aria-pressed={active}
                  className={`rounded-md border px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${active ? selectedClass : signupOptionClass}`}
                  key={slot.slot}
                  onClick={() => onSelect(slot)}
                  style={active ? selectedStyle : undefined}
                  type="button"
                >
                  <span className="block text-sm font-bold">{slot.slotLabel}</span>
                  <span className="mt-1 block text-xs opacity-75">
                    {slot.remaining === undefined
                      ? 'Locuri disponibile'
                      : `${slot.remaining} locuri rămase`}
                  </span>
                </button>
              )
            })}
        </div>
      </fieldset>
    </div>
  )
}
