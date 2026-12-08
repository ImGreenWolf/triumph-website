import { createEventOperationState, releaseEventOperation } from '@/utilities/eventOperationGuard'
import payloadConfig from '@payload-config'
import { APIError, getPayload, type Payload } from 'payload'

import type { Event, EventRegistration, User } from '@/payload-types'
import { canCheckInEvent, canManageEvent, getRelationshipID } from '@/utilities/eventAccess'
import { findEventSlot } from '@/utilities/eventRegistration'
import { MAX_EVENT_GUESTS } from '@/utilities/eventPeople'
import {
  AGE_GROUP_ERROR,
  calculateEventPayment,
  isAgeGroup,
  parseMoneyBani,
} from '@/utilities/eventPayment'
import { handleDuplicateCleanup } from '@/collections/Events/duplicateCleanup'

const allowedStatuses = new Set(['registered', 'present', 'absent'])

export async function POST(request: Request) {
  const payload = await getPayload({ config: payloadConfig })
  const authentication = await authenticateRequest(request, payload)
  if ('response' in authentication) return authentication.response

  let input: unknown

  try {
    input = await request.json()
  } catch {
    return Response.json({ message: 'Datele trimise nu sunt valide.' }, { status: 400 })
  }

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return Response.json({ message: 'Datele trimise nu sunt valide.' }, { status: 400 })
  }
  const body = input as Record<string, unknown>
  if (body.action === 'preview-duplicates' || body.action === 'remove-duplicates') {
    return handleDuplicateCleanup(payload, authentication.user, body)
  }
  const eventID = normalizeText(body.eventId)
  const dayID = normalizeText(body.dayId)
  const slotID = normalizeText(body.slotId)
  const name = normalizeText(body.name)
  const email = normalizeText(body.email).toLocaleLowerCase('ro')
  const phone = normalizeText(body.phone)
  const ageGroup = body.ageGroup
  const guests = body.guests === undefined ? 0 : Number(body.guests)

  if (!eventID || !dayID || !slotID) {
    return Response.json({ message: 'Selectează ziua și tura participantului.' }, { status: 400 })
  }

  if (!name || name.length > 160) {
    return Response.json({ message: 'Completează numele participantului.' }, { status: 400 })
  }

  if (email && !isValidEmail(email)) {
    return Response.json({ message: 'Adresa de email nu este validă.' }, { status: 400 })
  }

  if (phone.length > 50) {
    return Response.json({ message: 'Numărul de telefon este prea lung.' }, { status: 400 })
  }

  if (!isAgeGroup(ageGroup)) {
    return Response.json({ message: AGE_GROUP_ERROR }, { status: 400 })
  }

  if (!Number.isInteger(guests) || guests < 0 || guests > 50) {
    return Response.json(
      { message: 'Numărul de însoțitori trebuie să fie între 0 și 50.' },
      { status: 400 },
    )
  }

  let event: Event

  try {
    event = (await payload.findByID({
      collection: 'events',
      depth: 0,
      id: eventID,
      overrideAccess: true,
    })) as Event
  } catch {
    return Response.json({ message: 'Evenimentul nu a fost găsit.' }, { status: 404 })
  }

  if (!canCheckInEvent(event, authentication.user)) {
    return Response.json(
      { message: 'Nu ai permisiunea de a gestiona acest eveniment.' },
      { status: 403 },
    )
  }

  const { day, slot } = findEventSlot(event, dayID, slotID)
  if (!day?.id || !slot?.id) {
    return Response.json({ message: 'Tura selectată nu mai există.' }, { status: 400 })
  }

  const payment = calculateEventPayment(event, guests, body.totalCollected)
  if (payment.error) return Response.json({ message: payment.error }, { status: 400 })

  const operationState = createEventOperationState()
  operationState.capacityOverrideReason = normalizeText(body.capacityOverrideReason)
  try {
    const created = (await payload.create({
      collection: 'event-registrations',
      context: {
        eventRegistrationWalkIn: true,
        eventOperationState: operationState,
      },
      data: {
        ageGroup,
        consumptionAmount: payment.consumptionAmount,
        day: day.id,
        donation: payment.donation!,
        email: email || undefined,
        event: event.id,
        guests,
        name,
        phone: phone || undefined,
        slot: slot.id,
        status: 'present',
        timeOfArrival: new Date().toISOString(),
      },
      overrideAccess: true,
      user: authentication.user,
    })) as EventRegistration

    return Response.json(
      {
        registration: serializeRegistration(created),
      },
      { status: 201 },
    )
  } catch (error) {
    await releaseEventOperation(payload, operationState)
    return Response.json(
      {
        message: error instanceof Error ? error.message : 'Participantul nu a putut fi adăugat.',
      },
      { status: getErrorStatus(error) },
    )
  }
}

export async function PATCH(request: Request) {
  const payload = await getPayload({ config: payloadConfig })
  const authentication = await authenticateRequest(request, payload)
  if ('response' in authentication) return authentication.response

  let input: unknown

  try {
    input = await request.json()
  } catch {
    return Response.json({ message: 'Datele trimise nu sunt valide.' }, { status: 400 })
  }

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return Response.json({ message: 'Datele trimise nu sunt valide.' }, { status: 400 })
  }
  const body = input as Record<string, unknown>
  const registrationID = typeof body.registrationId === 'string' ? body.registrationId : ''
  const status = typeof body.status === 'string' ? body.status : ''
  const editing = body.action === 'edit-registration'

  if (!registrationID || (!editing && !allowedStatuses.has(status))) {
    return Response.json({ message: 'Selectează o înscriere și un status valid.' }, { status: 400 })
  }

  let registration: EventRegistration

  try {
    registration = (await payload.findByID({
      collection: 'event-registrations',
      depth: 0,
      id: registrationID,
      overrideAccess: true,
    })) as EventRegistration
  } catch {
    return Response.json({ message: 'Înscrierea nu a fost găsită.' }, { status: 404 })
  }

  const eventID = getRelationshipID(registration.event)
  const event = (await payload.findByID({
    collection: 'events',
    depth: 0,
    id: eventID,
    overrideAccess: true,
  })) as Event
  if (!(editing ? canManageEvent : canCheckInEvent)(event, authentication.user)) {
    return Response.json(
      { message: 'Nu ai permisiunea de a gestiona acest eveniment.' },
      { status: 403 },
    )
  }

  if (registration.status === 'cancelled') {
    return Response.json(
      { message: 'Înscrierea a fost anulată.', registration: serializeRegistration(registration) },
      { status: 409 },
    )
  }

  if (!Number.isInteger(body.expectedVersion) || Number(body.expectedVersion) < 0)
    return Response.json({ message: 'Reîncarcă înscrierea înainte de salvare.' }, { status: 400 })
  if (Number(body.expectedVersion) !== Number(registration.operationVersion || 0))
    return Response.json(
      {
        message:
          'Alt membru a modificat această înscriere. Verifică datele actualizate înainte de confirmare.',
        registration: serializeRegistration(registration),
      },
      { status: 409 },
    )

  let paymentData = {}
  if (!editing && status === 'present') {
    if (!isAgeGroup(body.ageGroup)) {
      return Response.json({ message: AGE_GROUP_ERROR }, { status: 400 })
    }
    if (
      registration.registeredGuests != null &&
      registration.status !== 'present' &&
      typeof body.guests !== 'number' &&
      (typeof body.guests !== 'string' || !body.guests.trim())
    ) {
      return Response.json({ message: 'Introdu numărul de însoțitori prezenți.' }, { status: 400 })
    }
    const guests = body.guests === undefined ? (registration.guests ?? 0) : Number(body.guests)
    const payment = calculateEventPayment(event, guests, body.totalCollected)
    if (payment.error) return Response.json({ message: payment.error }, { status: 400 })
    paymentData = {
      ageGroup: body.ageGroup,
      consumptionAmount: payment.consumptionAmount,
      donation: payment.donation!,
      guests,
    }
  }

  const operationState = createEventOperationState()
  operationState.expectedVersion = Number(body.expectedVersion)
  operationState.capacityOverrideReason = normalizeText(body.capacityOverrideReason)
  try {
    const updated = (await payload.update({
      collection: 'event-registrations',
      data: editing
        ? readRegistrationEdit(body, registration, event)
        : {
            ...paymentData,
            name: registration.name?.trim() || registration.email || 'Participant fără nume',
            phone: registration.phone?.trim() || undefined,
            status: status as 'registered' | 'present' | 'absent',
            timeOfArrival:
              status === 'present' ? registration.timeOfArrival || new Date().toISOString() : null,
          },
      id: registrationID,
      overrideAccess: true,
      user: authentication.user,
      context: { eventOperationState: operationState },
    })) as EventRegistration

    return Response.json({
      registration: serializeRegistration(updated),
    })
  } catch (error) {
    await releaseEventOperation(payload, operationState)
    return registrationErrorResponse(payload, registrationID, error)
  }
}

function readRegistrationEdit(
  body: Record<string, unknown>,
  registration: EventRegistration,
  event: Event,
): Partial<EventRegistration> {
  const { day, slot } = findEventSlot(event, normalizeText(body.dayId), normalizeText(body.slotId))
  if (!day?.id || !slot?.id) throw new APIError('Selectează o tură disponibilă.', 400)

  const { guests, status, ageGroup } = body
  if (
    typeof guests !== 'number' ||
    !Number.isInteger(guests) ||
    guests < 0 ||
    guests > MAX_EVENT_GUESTS
  )
    throw new APIError('Numărul de însoțitori trebuie să fie între 0 și 50.', 400)
  if (status === 'present' && registration.status !== 'present')
    throw new APIError('Folosește confirmarea de check-in pentru a înregistra sosirea.', 400)
  if (status !== 'registered' && status !== 'absent' && status !== 'present')
    throw new APIError('Selectează un status valid.', 400)
  if (ageGroup !== null && !isAgeGroup(ageGroup)) throw new APIError(AGE_GROUP_ERROR, 400)

  const data: Partial<EventRegistration> = { day: day.id, slot: slot.id, guests }
  if (status !== registration.status) Object.assign(data, { status, timeOfArrival: null })
  if (ageGroup !== (registration.ageGroup ?? null)) data.ageGroup = ageGroup

  for (const field of ['name', 'email', 'phone', 'questions'] as const) {
    if (field in body && typeof body[field] !== 'string')
      throw new APIError('Datele de contact sau mențiunea nu sunt valide.', 400)
  }
  if ('name' in body) {
    const name = normalizeText(body.name)
    if (!name || name.length > 160) throw new APIError('Completează numele participantului.', 400)
    data.name = name
  } else if (!registration.name?.trim()) {
    data.name = registration.email || 'Participant fără nume'
  }
  if ('email' in body) {
    const email = normalizeText(body.email).toLocaleLowerCase('ro')
    if (email && !isValidEmail(email)) throw new APIError('Adresa de email nu este validă.', 400)
    data.email = email || null
  }
  if ('phone' in body) {
    const phone = normalizeText(body.phone)
    if (phone.length > 50) throw new APIError('Numărul de telefon este prea lung.', 400)
    data.phone = phone || null
  }
  if ('questions' in body) data.questions = normalizeText(body.questions) || null

  for (const field of ['donation', 'consumptionAmount'] as const) {
    if (!(field in body)) continue
    const amount = body[field]
    if (field === 'consumptionAmount' && amount === null) {
      data.consumptionAmount = null
      continue
    }
    const bani = parseMoneyBani(amount)
    if (bani === null) throw new APIError('Introdu o sumă validă, cu cel mult două zecimale.', 400)
    data[field] = bani / 100
  }
  return data
}

export async function DELETE(request: Request) {
  const payload = await getPayload({ config: payloadConfig })
  const authentication = await authenticateRequest(request, payload)
  if ('response' in authentication) return authentication.response

  let input: unknown

  try {
    input = await request.json()
  } catch {
    return Response.json({ message: 'Datele trimise nu sunt valide.' }, { status: 400 })
  }

  if (!input || typeof input !== 'object' || Array.isArray(input))
    return Response.json({ message: 'Datele trimise nu sunt valide.' }, { status: 400 })
  const body = input as Record<string, unknown>
  const registrationID = typeof body.registrationId === 'string' ? body.registrationId : ''

  if (!registrationID) {
    return Response.json({ message: 'Selectează o înscriere validă.' }, { status: 400 })
  }

  let registration: EventRegistration

  try {
    registration = (await payload.findByID({
      collection: 'event-registrations',
      depth: 0,
      id: registrationID,
      overrideAccess: true,
    })) as EventRegistration
  } catch {
    return Response.json({ message: 'Înscrierea nu a fost găsită.' }, { status: 404 })
  }

  const eventID = getRelationshipID(registration.event)
  const event = (await payload.findByID({
    collection: 'events',
    depth: 0,
    id: eventID,
    overrideAccess: true,
  })) as Event

  if (!canManageEvent(event, authentication.user)) {
    return Response.json(
      { message: 'Nu ai permisiunea de a gestiona acest eveniment.' },
      { status: 403 },
    )
  }

  if (!Number.isInteger(body.expectedVersion) || Number(body.expectedVersion) < 0)
    return Response.json({ message: 'Reîncarcă înscrierea înainte de salvare.' }, { status: 400 })
  if (Number(body.expectedVersion) !== Number(registration.operationVersion || 0))
    return Response.json(
      {
        message:
          'Alt membru a modificat această înscriere. Verifică datele actualizate înainte de confirmare.',
        registration: serializeRegistration(registration),
      },
      { status: 409 },
    )

  if (registration.status === 'cancelled') {
    return Response.json({ registration: serializeRegistration(registration) })
  }

  const operationState = createEventOperationState()
  operationState.expectedVersion = Number(body.expectedVersion)
  try {
    const updated = (await payload.update({
      collection: 'event-registrations',
      data: {
        status: 'cancelled',
        timeOfArrival: null,
      },
      id: registrationID,
      overrideAccess: true,
      user: authentication.user,
      context: { eventOperationState: operationState },
    })) as EventRegistration

    return Response.json({
      registration: serializeRegistration(updated),
    })
  } catch (error) {
    await releaseEventOperation(payload, operationState)
    return registrationErrorResponse(payload, registrationID, error)
  }
}

async function registrationErrorResponse(payload: Payload, id: string, error: unknown) {
  const status = getErrorStatus(error)
  const latest =
    status === 409
      ? await payload
          .findByID({ collection: 'event-registrations', id, depth: 0, overrideAccess: true })
          .catch(() => null)
      : null
  return Response.json(
    {
      message: error instanceof Error ? error.message : 'Modificarea nu a putut fi salvată.',
      ...(latest ? { registration: serializeRegistration(latest) } : {}),
    },
    { status },
  )
}

async function authenticateRequest(
  request: Request,
  payload: Payload,
): Promise<{ response: Response } | { user: User }> {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return { response: Response.json({ message: 'Cerere nepermisă.' }, { status: 403 }) }
  }

  const authHeaders = new Headers(request.headers)
  authHeaders.delete('origin')
  if (!authHeaders.has('sec-fetch-site')) {
    authHeaders.set('sec-fetch-site', 'same-origin')
  }
  const auth = await payload.auth({ headers: authHeaders })

  if (!auth.user) {
    return {
      response: Response.json(
        { message: 'Sesiunea a expirat. Autentifică-te din nou.' },
        { status: 401 },
      ),
    }
  }

  return { user: auth.user as User }
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function serializeRegistration(registration: EventRegistration) {
  return {
    operationVersion: registration.operationVersion || 0,
    lastHandledName: registration.lastHandledName || '',
    lastHandledAt: registration.lastHandledAt || null,
    ageGroup: registration.ageGroup ?? null,
    consumptionAmount: registration.consumptionAmount ?? null,
    createdAt: registration.createdAt,
    day: registration.day,
    donation: registration.donation ?? 0,
    email: registration.email ?? '',
    guests: registration.guests ?? 0,
    registeredGuests: registration.registeredGuests,
    id: registration.id,
    name: registration.name,
    phone: registration.phone ?? '',
    questions: registration.questions ?? null,
    formAnswers: registration.formAnswers,
    slot: registration.slot,
    status: registration.status,
    timeOfArrival: registration.timeOfArrival ?? null,
  }
}

function getErrorStatus(error: unknown) {
  if (!error || typeof error !== 'object' || !('status' in error)) return 400
  const status = Number(error.status)
  return Number.isInteger(status) && status >= 400 && status < 600 ? status : 400
}
