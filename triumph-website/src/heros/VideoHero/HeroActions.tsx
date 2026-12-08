import React from 'react'

import { CMSLink } from '@/components/Link'

import { DEFAULT, INLINE } from './constants'

export type HeroLink = React.ComponentProps<typeof CMSLink>

type Props = {
  primary?: HeroLink | null
  secondary?: HeroLink | null
}

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/**
 * One clear action and one quiet alternative: a solid button (full width on phones)
 * and a text link beneath it, or beside it from the small breakpoint up.
 */
export function HeroActions({ primary, secondary }: Props) {

  if (!primary && !secondary)
    return null

  return (
    <div
      className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-6"
      data-hero-links=""
    >
      {primary && (
        <CMSLink
          {...primary}
          appearance={DEFAULT}
          className={`h-auto min-h-12 w-full rounded-full bg-white px-8 py-3 text-base font-semibold whitespace-normal text-primary-foreground shadow-lg shadow-black/25 transition-colors duration-200 [overflow-wrap:anywhere] hover:bg-white/90 active:bg-white/80 motion-reduce:transition-none sm:w-auto ${FOCUS_RING}`}
        />
      )}
      {secondary && (
        <CMSLink
          {...secondary}
          appearance={INLINE}
          className={`group inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-base font-medium text-white underline-offset-4 hover:underline sm:justify-start ${FOCUS_RING}`}
        >
          <span
            aria-hidden="true"
            className="transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
          >
            →
          </span>
        </CMSLink>
      )}
    </div>
  )
}
