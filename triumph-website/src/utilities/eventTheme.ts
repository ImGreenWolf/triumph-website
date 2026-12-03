import type { Event } from '@/payload-types'
import { getContrastTextColor } from '@/utilities/eventDisplay'

type EventColors = Pick<Event, 'cardColor' | 'primaryColor' | 'secondaryColor' | 'useColors'>

export type EventThemeDefaults = {
  accent: string
  background: string
  card: string
}

export const eventSignupThemeDefaults = {
  accent: '#00a2e0',
  background: '#141e34',
  card: '#141e34',
} satisfies EventThemeDefaults

export function getEventTheme(event: EventColors, defaults: EventThemeDefaults) {
  const colorsEnabled = event.useColors === true
  const background = colorsEnabled
    ? normalizeThemeColor(event.primaryColor, defaults.background)
    : defaults.background
  const accent = colorsEnabled
    ? normalizeThemeColor(event.secondaryColor, defaults.accent)
    : defaults.accent
  const card = colorsEnabled ? normalizeThemeColor(event.cardColor, defaults.card) : defaults.card

  return {
    accent,
    accentForeground: getContrastTextColor(accent) ?? '#ffffff',
    background,
    backgroundForeground: getContrastTextColor(background) ?? '#152039',
    card,
    cardForeground: getContrastTextColor(card) ?? '#152039',
  }
}

function normalizeThemeColor(value: string | null | undefined, fallback: string) {
  return value && getContrastTextColor(value) ? value : fallback
}

export function getEventSignupFieldColors(primaryColor: string) {
  const channels = getColorChannels(primaryColor).map((channel) => Math.round(channel * 0.7))

  return {
    background: `rgb(${channels.join(', ')})`,
    foreground: getReadableTextColor(channels),
  }
}

export function getEventThemeTextColor(color: string) {
  return getReadableTextColor(getColorChannels(color))
}

function getColorChannels(color: string) {
  const hex = color.replace(/^#/, '')
  const expanded = /^[0-9a-f]{3}$/i.test(hex) ? hex.replace(/./g, '$&$&') : hex
  const base = /^[0-9a-f]{6}$/i.test(expanded) ? expanded : '141e34'

  return [0, 2, 4].map((index) => parseInt(base.slice(index, index + 2), 16))
}

function getReadableTextColor(channels: number[]) {
  const [red, green, blue] = channels.map((channel) => {
    const srgb = channel / 255
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4)
  })
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue

  return luminance > 0.179 ? '#000000' : '#ffffff'
}
