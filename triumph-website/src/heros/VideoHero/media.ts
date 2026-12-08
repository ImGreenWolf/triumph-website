import { preload } from 'react-dom'

import type { Media as MediaType } from '@/payload-types'

import { getMediaUrl } from '@/utilities/getMediaUrl'

import {
  FULL_WIDTH_SIZES,
  MIME_IMAGE_PREFIX,
  PRELOAD_IMAGE,
  PRELOAD_VIDEO,
  PRIORITY_HIGH,
} from './constants'

type MediaField = MediaType | string | null | undefined

/** Responsive poster image: a sharp srcSet, a fallback URL and a tiny blurred placeholder. */
export type PosterAsset = {
  fallbackUrl: string
  placeholderUrl: string
  srcSet: string
}

/** One orientation (vertical or landscape) of the hero background, resolved for rendering. */
export type HeroSource = {
  placeholderUrl: string
  posterSrcSet: string
  posterUrl: string
  videoType: string
  videoUrl: string
}

export function getVideoMedia(media: MediaField) {

  return media && typeof media === 'object' ? media : null
}

export function getImageMedia(media: MediaField) {

  return media && typeof media === 'object' && media.mimeType?.includes(MIME_IMAGE_PREFIX)
    ? media
    : null
}

export function getVideoUrl(media: MediaType | null) {

  return media?.url ? getMediaUrl(media.url, media.updatedAt) : ''
}

/** A still frame for a video document, used when no poster image was uploaded. */
export function getVideoThumbnailUrl(media: MediaType | null) {

  const url =
    media?.sizes?.large?.url ||
    media?.sizes?.medium?.url ||
    media?.sizes?.xlarge?.url ||
    media?.thumbnailURL ||
    media?.url

  return url ? getMediaUrl(url, media?.updatedAt) : ''
}

export function getPosterAsset(media: MediaType | null): PosterAsset | null {

  if (!media)
    return null

  const candidates = [
    media.sizes?.small,
    media.sizes?.medium,
    media.sizes?.large,
    media.sizes?.xlarge,
    media.width && media.url ? { url: media.url, width: media.width } : null,
  ].filter((size): size is { url: string; width: number } => Boolean(size?.url && size.width))

  const placeholder =
    media.sizes?.thumbnail?.url || media.sizes?.small?.url || media.thumbnailURL || media.url
  const fallback = media.sizes?.medium?.url || media.sizes?.large?.url || media.url || placeholder

  if (!placeholder || !fallback)
    return null

  return {
    fallbackUrl:    getMediaUrl(fallback, media.updatedAt),
    placeholderUrl: getMediaUrl(placeholder, media.updatedAt),
    srcSet:         candidates
      .map((size) => `${getMediaUrl(size.url, media.updatedAt)} ${size.width}w`)
      .join(', '),
  }
}

/** Resolves a video and its optional poster image into the URLs the background needs. */
export function resolveHeroSource(video: MediaField, poster: MediaField): HeroSource {

  const videoMedia  = getVideoMedia(video)
  const posterAsset = getPosterAsset(getImageMedia(poster))
  const posterUrl   = posterAsset?.fallbackUrl || getVideoThumbnailUrl(videoMedia)

  return {
    placeholderUrl: posterAsset?.placeholderUrl || posterUrl,
    posterSrcSet:   posterAsset?.srcSet || posterUrl,
    posterUrl,
    videoType:      videoMedia?.mimeType || '',
    videoUrl:       getVideoUrl(videoMedia),
  }
}

/** Hints the browser to fetch the poster and video for the matching viewport first. */
export function preloadHeroSource(source: HeroSource, mediaQuery: string) {

  if (source.videoUrl)
    preload(source.videoUrl, {
      as:            PRELOAD_VIDEO,
      fetchPriority: PRIORITY_HIGH,
      media:         mediaQuery,
      type:          source.videoType || undefined,
    })
  if (source.posterUrl)
    preload(source.posterUrl, {
      as:            PRELOAD_IMAGE,
      fetchPriority: PRIORITY_HIGH,
      imageSizes:    FULL_WIDTH_SIZES,
      imageSrcSet:   source.posterSrcSet || undefined,
      media:         mediaQuery,
    })
}
