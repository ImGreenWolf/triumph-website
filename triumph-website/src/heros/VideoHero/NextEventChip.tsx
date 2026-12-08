import Link from 'next/link'
import React from 'react'

import { getEventStartDate } from '@/utilities/eventDisplay'

import { type ChipEvent, getEventHref } from './actions'
import { CHIP_DATE_LOCALE, NEXT_EVENT_LABEL } from './constants'

const chipDateFormatter = new Intl.DateTimeFormat(CHIP_DATE_LOCALE, {
  day:   'numeric',
  month: 'short',
})

/** Small pill above the headline: "● 14 dec. · Gala →", linking to the event page. */
export function NextEventChip({ event }: { event: ChipEvent }) {

  const start = getEventStartDate(event)

  return (
    <Link
      className="group inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-full border border-white/25 bg-black/40 py-2 pr-4 pl-3 text-sm text-white backdrop-blur-md transition-colors duration-200 hover:border-white/60 hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none"
      href={getEventHref(event)}
    >
      <span aria-hidden="true" className="relative flex size-2 shrink-0">
        <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:hidden" />
        <span className="relative size-2 rounded-full bg-emerald-400" />
      </span>
      <span className="sr-only">{NEXT_EVENT_LABEL}: </span>
      {start && (
        <time className="shrink-0 font-semibold" dateTime={start.toISOString()}>
          {chipDateFormatter.format(start)}
        </time>
      )}
      {start && (
        <span aria-hidden="true" className="text-white/50">
          ·
        </span>
      )}
      <span className="truncate">{event.name}</span>
      <span
        aria-hidden="true"
        className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
      >
        →
      </span>
    </Link>
  )
}
