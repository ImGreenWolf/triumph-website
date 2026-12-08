/** Viewport queries that choose between the vertical (mobile) and landscape (desktop) assets. */
export const DESKTOP_QUERY        = '(min-width: 1024px)'
export const MOBILE_QUERY         = '(max-width: 1023px)'
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

export const MIME_IMAGE_PREFIX = 'image'
export const PRELOAD_VIDEO     = 'video'
export const PRELOAD_IMAGE     = 'image'
export const PRIORITY_HIGH     = 'high'
export const FULL_WIDTH_SIZES  = '100vw'
export const TITLE_MEDIA_SIZES = '(min-width: 624px) 576px, calc(100vw - 48px)'

export const TITLE_INPUT_TEXT = 'text'
export const OUTLINE          = 'outline'
export const DEFAULT          = 'default'
export const INLINE           = 'inline'

/** What the hero's primary button promotes; chosen per page in the CMS. */
export const HERO_FOCUS = {
  join:      'join',
  nextEvent: 'nextEvent',
} as const

export type HeroFocus = (typeof HERO_FOCUS)[keyof typeof HERO_FOCUS]

export const EVENTS_ROUTE       = '/events'
export const LINK_TYPE_CUSTOM   = 'custom'
export const CHIP_DATE_LOCALE   = 'ro-RO'
export const NEXT_EVENT_LABEL   = 'Următorul eveniment'
export const NEXT_EVENT_CTA     = 'Detalii și înscriere'
export const VIDEO_HERO_TYPE    = 'videoHero'
