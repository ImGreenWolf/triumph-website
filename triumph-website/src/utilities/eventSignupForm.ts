import type { Event, EventRegistration } from '@/payload-types'
import { MAX_EVENT_GUESTS } from './eventPeople'

export type EventSignupForm = NonNullable<Event['registrationForm']>
export type EventSignupField = NonNullable<EventSignupForm['fields']>[number]
export type EventSignupAnswer = NonNullable<EventRegistration['formAnswers']>[number]

export const EVENT_FORM_FIELD_NAME = /^[a-z][a-z0-9_-]{0,47}$/
export const EVENT_FORM_FILE_BYTES = 4 * 1024 * 1024
export const EVENT_FORM_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const
export const EVENT_FORM_AGE_OPTIONS = [
  { label: 'Minor — sub 18 ani', value: 'minor' },
  { label: 'Major — 18+', value: 'adult' },
] as const
export const UNNAMED_EVENT_PARTICIPANT = 'Participant fără nume'

export function eventFormInputName(name: string) {
  return `answer_${name}`
}

export function getEventConfirmationEmailField(fields: EventSignupField[]) {
  const emails = fields.filter((field) => field.blockType === 'eventEmail')
  return emails.find((field) => field.sendConfirmation) ?? emails[0]
}

export function getEventSignupGuestLimit(
  field: Extract<EventSignupField, { blockType: 'eventGuests' }>,
) {
  return field.maxGuests ?? MAX_EVENT_GUESTS
}

export function getEventSignupOptions(
  field: Extract<EventSignupField, { blockType: 'eventSelect' | 'eventRadio' }>,
) {
  return field.useAgeOptions ? EVENT_FORM_AGE_OPTIONS : (field.options ?? [])
}

export function getEventSignupFileTypes(
  field: Extract<EventSignupField, { blockType: 'eventFile' }>,
) {
  return field.fileTypes?.length ? field.fileTypes : EVENT_FORM_FILE_TYPES
}

export function getEventSignupFileLimit(
  field: Extract<EventSignupField, { blockType: 'eventFile' }>,
) {
  return Math.min(EVENT_FORM_FILE_BYTES, (field.maxSizeMB || 4) * 1024 * 1024)
}

export function getEventSignupAnswerValue(answer: EventSignupAnswer) {
  return answer.displayValue ?? answer.value
}

export function eventSignupDownloadURL(registrationId: string, field: string) {
  return `/api/event-registrations/${encodeURIComponent(registrationId)}/files/${encodeURIComponent(field)}`
}
