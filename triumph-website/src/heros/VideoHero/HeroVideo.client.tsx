'use client'

import React, { useEffect, useRef, useState } from 'react'

import { cn } from '@/utilities/ui'

import { observeHeroActivity } from './activity'
import { DESKTOP_QUERY, FULL_WIDTH_SIZES, MOBILE_QUERY, REDUCED_MOTION_QUERY } from './constants'
import type { HeroSource } from './media'

type Props = {
  landscape: HeroSource
  vertical: HeroSource
}

/** Tracks the desktop breakpoint; null until mounted, so the server renders only posters. */
function useIsDesktop() {

  const [isDesktop, setIsDesktop] = useState<boolean | null>(null)

  useEffect(() => {

    const query  = window.matchMedia(DESKTOP_QUERY)
    const update = () => setIsDesktop(query.matches)

    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return isDesktop
}

/**
 * Background of the hero: a blurred placeholder, the sharp poster (the LCP element) and
 * the muted looping video, which fades in once it can play. The video plays only while
 * the hero is on screen, the tab is visible and the visitor has not asked for less motion.
 */
export function HeroVideo({ landscape, vertical }: Props) {

  const videoRef  = useRef<HTMLVideoElement>(null)
  const isDesktop = useIsDesktop()

  const [isReady, setIsReady]             = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  const primary   = isDesktop ? landscape : vertical
  const secondary = isDesktop ? vertical : landscape
  const videoUrl  = isDesktop === null ? '' : primary.videoUrl || secondary.videoUrl
  const hasPoster = Boolean(primary.posterUrl || secondary.posterUrl)

  useEffect(() => {

    // eslint-disable-next-line react-hooks/set-state-in-effect -- A new source starts a new load lifecycle.
    setIsReady(false)

    const video = videoRef.current

    if (!video || !videoUrl)
      return

    const motion = window.matchMedia(REDUCED_MOTION_QUERY)
    let visible  = true

    const update = () => {

      setReducedMotion(motion.matches)
      if (visible && !motion.matches)
        video.play().catch(() => {
          // Autoplay can be delayed or refused; the poster stays visible meanwhile.
        })
      else
        video.pause()
    }

    const stopObserving = observeHeroActivity(video, (active) => {

      visible = active
      update()
    })

    motion.addEventListener('change', update)
    return () => {

      stopObserving()
      motion.removeEventListener('change', update)
      video.pause()
    }
  }, [videoUrl])

  const showVideo = isReady && !reducedMotion

  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-black select-none">
      {(vertical.placeholderUrl || landscape.placeholderUrl) && (
        <picture className="pointer-events-none absolute inset-0">
          <PosterSources landscape={landscape.placeholderUrl} vertical={vertical.placeholderUrl} />
          <img
            alt=""
            className="size-full scale-105 object-cover blur-md"
            decoding="async"
            loading="eager"
            src={vertical.placeholderUrl || landscape.placeholderUrl}
          />
        </picture>
      )}

      {hasPoster && (
        <picture
          className={cn(
            'pointer-events-none absolute inset-0 transition-opacity duration-500 ease-out motion-reduce:transition-none',
            showVideo ? 'opacity-0' : 'opacity-100',
          )}
        >
          <PosterSources
            landscape={landscape.posterSrcSet}
            sizes={FULL_WIDTH_SIZES}
            vertical={vertical.posterSrcSet}
          />
          <img
            alt=""
            className="size-full object-cover"
            decoding="async"
            fetchPriority="high"
            loading="eager"
            src={vertical.posterUrl || landscape.posterUrl}
          />
        </picture>
      )}

      {videoUrl && (
        <video
          className={cn(
            'pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-700 ease-out motion-reduce:transition-none',
            hasPoster && !showVideo ? 'opacity-0' : 'opacity-100',
          )}
          key={videoUrl}
          loop
          muted
          onCanPlay={() => setIsReady(true)}
          onPlaying={() => setIsReady(true)}
          playsInline
          preload="auto"
          ref={videoRef}
          src={videoUrl}
          tabIndex={-1}
        />
      )}
    </div>
  )
}

/** Vertical art below the desktop breakpoint, landscape art above; either may be missing. */
function PosterSources({
  landscape,
  sizes,
  vertical,
}: {
  landscape: string
  sizes?: string
  vertical: string
}) {

  return (
    <>
      {vertical && (
        <source media={landscape ? MOBILE_QUERY : undefined} sizes={sizes} srcSet={vertical} />
      )}
      {landscape && (
        <source media={vertical ? DESKTOP_QUERY : undefined} sizes={sizes} srcSet={landscape} />
      )}
    </>
  )
}
