import { ArrowDown } from 'lucide-react'
import React from 'react'

import type { Media as MediaType, Page } from '@/payload-types'

import { getNextPublicEvent } from '@/app/(frontend)/events/queryEvents'
import { Media } from '@/components/Media'
import RichText from '@/components/RichText'

import {
  DESKTOP_QUERY,
  MOBILE_QUERY,
  TITLE_INPUT_TEXT,
  TITLE_MEDIA_SIZES,
} from './constants'
import { HandwritingHeadline } from './HandwritingHeadline'
import { planActions } from './actions'
import { HeroActions } from './HeroActions'
import { HeroVideo } from './HeroVideo.client'
import { preloadHeroSource, resolveHeroSource } from './media'
import { NextEventChip } from './NextEventChip'
import { resolveHandwriting } from './settings'

type VideoHeroProps = Page['hero'] & {
  posterLandscape?: MediaType | string | null
  posterVertical?: MediaType | string | null
}

function Title({ title }: { title: Page['hero']['title'] }) {

  if (title?.inputType === TITLE_INPUT_TEXT)
    return (
      <h1 className="w-full text-[clamp(2.5rem,11vw,5.5rem)] leading-[1.05] font-semibold tracking-tight text-balance [overflow-wrap:anywhere]">
        {title.text}
      </h1>
    )
  if (title?.media)
    return (
      <Media
        priority
        resource={title.media}
        htmlElement="h1"
        className="w-full max-w-md"
        pictureClassName="block w-full"
        imgClassName="h-auto max-h-[28svh] w-auto max-w-full object-contain object-left"
        size={TITLE_MEDIA_SIZES}
      />
    )
  return null
}

/**
 * Full-screen video hero, mobile first: the video fills the viewport and the headline,
 * description and actions sit in the bottom third, within thumb reach, over a gradient
 * that keeps them legible on any frame.
 */
export async function VideoHero({
  focus,
  links,
  title,
  mediaVertical,
  mediaLandscape,
  posterLandscape,
  posterVertical,
  richText,
  handwriting,
}: VideoHeroProps) {

  const handwritingSettings = resolveHandwriting(handwriting)
  const hasHandwriting      = handwritingSettings.entries.length > 0
  const hasTitle            =
    title?.inputType === TITLE_INPUT_TEXT ? Boolean(title.text?.trim()) : Boolean(title?.media)
  const vertical            = resolveHeroSource(mediaVertical, posterVertical)
  const landscape           = resolveHeroSource(mediaLandscape, posterLandscape)

  preloadHeroSource(vertical, MOBILE_QUERY)
  preloadHeroSource(landscape, DESKTOP_QUERY)

  const nextEvent              = await getNextPublicEvent()
  const { primary, secondary } = planActions(links, focus, nextEvent)

  const description = richText ? (
    <RichText
      className="w-full max-w-prose text-base leading-relaxed text-pretty text-white/90 [overflow-wrap:anywhere] sm:text-lg"
      data={richText}
      enableGutter={false}
      enableProse={false}
    />
  ) : null

  const buttons = <HeroActions primary={primary} secondary={secondary} />

  return (
    <section className="relative isolate flex min-h-svh flex-col justify-end bg-black pt-[calc(7rem_+_env(safe-area-inset-top,0px))] pr-[max(1.25rem,env(safe-area-inset-right,0px))] pb-[calc(5.5rem_+_env(safe-area-inset-bottom,0px))] pl-[max(1.25rem,env(safe-area-inset-left,0px))] text-white selection:bg-white selection:text-primary-foreground sm:px-10 lg:px-16 lg:pb-24">
      <HeroVideo landscape={landscape} vertical={vertical} />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ backgroundColor: `rgb(0 0 0 / ${handwritingSettings.backgroundDarkening}%)` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-black/35 via-transparent via-35% to-black/85"
      />

      <div className="relative mx-auto flex w-full max-w-6xl flex-col items-start">
        <div className="flex w-full max-w-2xl flex-col items-start gap-5 text-left">
          {nextEvent && <NextEventChip event={nextEvent} />}
          {hasHandwriting && handwriting ? (
            <HandwritingHeadline
              actions={buttons}
              config={handwriting}
              finalTitle={!handwritingSettings.loop && hasTitle ? <Title title={title} /> : null}
              key={JSON.stringify([handwriting, title])}
            >
              {description}
            </HandwritingHeadline>
          ) : (
            <div className="flex w-full flex-col items-start gap-5 sm:gap-6">
              <Title title={title} />
              {description}
              {buttons}
            </div>
          )}
        </div>
      </div>

      <ArrowDown
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[calc(1.5rem_+_env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2"
        stroke="white"
      />
    </section>
  )
}
