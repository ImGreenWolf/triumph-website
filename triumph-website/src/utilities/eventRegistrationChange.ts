import type { EventIntervalOption } from './eventRegistration'
import type { EventThemeDefaults } from './eventTheme'

export const REGISTRATION_EXISTS_CODE = 'event_registration_exists'
export const REGISTRATION_CHANGE_API = '/api/event-registration-change'
export const REGISTRATION_CHANGE_PAGE = '/registration-change'
export const CHANGE_LINK_REQUESTED =
  'Deja te-ai înscris la eveniment cu această adresă, vei primi un link pentru modificarea intervalului.'

export function registrationChangePath(eventSlug: string) {
  return `/events/${encodeURIComponent(eventSlug)}${REGISTRATION_CHANGE_PAGE}`
}

export type RegistrationChangeDetails = {
  eventName: string
  eventPath: string
  changePath: string
  theme: EventThemeDefaults
  dayLabel: string
  slotLabel: string
  people: number
  version: number
  options: EventIntervalOption[]
}

export async function requestRegistrationChange(email: string, eventId: string) {
  const response = await fetch(REGISTRATION_CHANGE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'request', email, eventId }),
  })
  if (!response.ok) throw new Error('Cererea nu a putut fi trimisă. Încearcă din nou.')
}
