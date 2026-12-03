import config from '@payload-config'
import { APIError, getPayload, type Payload } from 'payload'
import {
  parseRegistrationChangeToken,
  registrationChangeURL,
  verifyRegistrationChangeToken,
} from '@/collections/Events/registrationChangeToken'
import { registrationChangeEmail } from '@/collections/Events/registrationEmails'
import type { Event, EventRegistration } from '@/payload-types'
import { getRelationshipID } from '@/utilities/eventAccess'
import { eventModel, mongoID } from '@/utilities/eventMongo'
import { createEventOperationState, releaseEventOperation } from '@/utilities/eventOperationGuard'
import { registrationPeople } from '@/utilities/eventPeople'
import {
  findEventSlot,
  formatEventDayLabel,
  formatEventSlotLabel,
  getEventIntervalOption,
  getEventSlotAvailability,
} from '@/utilities/eventRegistration'
import {
  registrationChangePath,
  type RegistrationChangeDetails,
} from '@/utilities/eventRegistrationChange'
import { eventSignupThemeDefaults, getEventTheme } from '@/utilities/eventTheme'

const registrations = 'event-registrations'
const responseHeaders = { 'Cache-Control': 'private, no-store' }
const invalidLink =
  'Linkul este invalid sau a expirat. Trimite din nou formularul de înscriere cu aceeași adresă de email pentru a primi un link nou.'
type ChangeEvent = Pick<
  Event,
  'id' | 'name' | 'slug' | 'days' | 'useColors' | 'primaryColor' | 'secondaryColor' | 'cardColor'
>
type BookingSlot = Pick<EventRegistration, 'day' | 'slot' | 'guests' | 'operationVersion'>

function respond(body: object, status = 200) {
  return Response.json(body, { status, headers: responseHeaders })
}

function canMove(booking: Pick<EventRegistration, 'email' | 'status' | 'timeOfArrival'>) {
  return Boolean(booking.email && booking.status === 'registered' && !booking.timeOfArrival)
}

async function sendChangeLink(payload: Payload, email: unknown, eventId: unknown) {
  const submittedEmail = typeof email === 'string' ? email.trim() : ''
  const address = submittedEmail.toLowerCase()
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ||
    address.length > 254 ||
    typeof eventId !== 'string' ||
    !/^[a-f0-9]{24}$/.test(eventId)
  ) {
    return respond({ message: 'Datele trimise nu sunt valide.' }, 400)
  }
  const event = await payload.findByID({
    collection: 'events',
    id: eventId,
    depth: 0,
    overrideAccess: false,
    disableErrors: true,
  })
  if (!event || event.private) return respond({ ok: true })
  const {
    docs: [booking],
  } = await payload.find({
    collection: registrations,
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    select: { event: true, email: true, status: true, timeOfArrival: true },
    where: {
      event: { equals: eventId },
      email: { in: [address, submittedEmail] },
      status: { equals: 'registered' },
    },
  })
  if (!booking?.email || !canMove(booking)) return respond({ ok: true })

  const model = eventModel(payload, registrations)
  const _id = mongoID(payload, registrations, '_id', booking.id)
  const now = new Date()
  const claim = await model.updateOne(
    {
      _id,
      email: booking.email,
      status: 'registered',
      timeOfArrival: null,
      $or: [
        { changeLinkRequestedAt: null },
        { changeLinkRequestedAt: { $lte: new Date(now.getTime() - 300_000) } },
      ],
    },
    { $set: { changeLinkRequestedAt: now } },
    { timestamps: false },
  )
  if (claim.modifiedCount) {
    try {
      const url = registrationChangeURL(booking, event.slug, payload.config.secret)
      await payload.sendEmail({ ...registrationChangeEmail(event.name, url), to: booking.email })
    } catch {
      payload.logger.error('Emailul pentru modificarea înscrierii nu a putut fi trimis.')
      await model.updateOne(
        { _id, changeLinkRequestedAt: now },
        { $unset: { changeLinkRequestedAt: 1 } },
        { timestamps: false },
      )
      return respond({ message: 'Emailul nu a putut fi trimis. Încearcă din nou.' }, 503)
    }
  }
  return respond({ ok: true })
}

function bookingSummary(event: ChangeEvent, booking: BookingSlot) {
  const { day, slot } = findEventSlot(event, booking.day, booking.slot)
  const { accent, background, card } = getEventTheme(event, eventSignupThemeDefaults)
  return {
    eventName: event.name,
    eventPath: `/events/${encodeURIComponent(event.slug)}`,
    changePath: registrationChangePath(event.slug),
    theme: { accent, background, card },
    dayLabel: day?.eventDate ? formatEventDayLabel(day.eventDate) : 'Ziua nu mai este disponibilă',
    slotLabel: formatEventSlotLabel(slot?.startTime, slot?.endTime),
    people: registrationPeople(booking),
    version: booking.operationVersion ?? 0,
  }
}

async function readAvailability(payload: Payload, event: ChangeEvent, booking: BookingSlot) {
  const [booked, closed] = await Promise.all([
    payload.find({
      collection: registrations,
      depth: 0,
      limit: 0,
      pagination: false,
      overrideAccess: true,
      select: { day: true, slot: true, status: true, guests: true },
      where: { event: { equals: event.id }, status: { not_equals: 'cancelled' } },
    }),
    payload.find({
      collection: 'event-shifts',
      depth: 0,
      limit: 0,
      pagination: false,
      overrideAccess: true,
      select: { day: true, slot: true, closing: true },
      where: { event: { equals: event.id }, closing: { exists: true } },
    }),
  ])
  const locked = new Set(
    closed.docs
      .filter((shift) => shift.closing)
      .map((shift) => JSON.stringify([shift.day, shift.slot])),
  )
  const original = JSON.stringify([booking.day, booking.slot])
  const options = locked.has(original)
    ? []
    : getEventSlotAvailability({ event, registrations: booked.docs })
        .filter((slot) => {
          const key = JSON.stringify([slot.dayId, slot.slotId])
          return (
            slot.isAvailable &&
            slot.remaining >= registrationPeople(booking) &&
            key !== original &&
            !locked.has(key)
          )
        })
        .map(getEventIntervalOption)
  return { ...bookingSummary(event, booking), options } satisfies RegistrationChangeDetails
}

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site')
    return respond({ message: 'Cerere nepermisă.' }, 403)
  const body = await request.json().catch(() => null)
  if (body?.action !== 'request' && body?.action !== 'inspect' && body?.action !== 'move')
    return respond({ message: 'Cerere nevalidă.' }, 400)
  const token = body.action === 'request' ? null : parseRegistrationChangeToken(body.token)
  if (body.action !== 'request' && !token) return respond({ message: invalidLink }, 403)

  try {
    const payload = await getPayload({ config })
    if (!token) return await sendChangeLink(payload, body.email, body.eventId)
    const booking = await payload.findByID({
      collection: registrations,
      id: token.id,
      depth: 0,
      overrideAccess: true,
      disableErrors: true,
      select: {
        event: true,
        email: true,
        status: true,
        timeOfArrival: true,
        day: true,
        slot: true,
        guests: true,
        operationVersion: true,
      },
    })
    if (!booking || !verifyRegistrationChangeToken(token, booking, payload.config.secret))
      return respond({ message: invalidLink }, 403)
    if (!canMove(booking))
      return respond({ message: 'Înscrierea nu mai poate fi modificată online.' }, 409)
    const eventId = getRelationshipID(booking.event)
    if (!eventId) return respond({ message: invalidLink }, 403)
    const event = await payload.findByID({
      collection: 'events',
      id: eventId,
      depth: 0,
      overrideAccess: true,
      disableErrors: true,
      select: {
        slug: true,
        name: true,
        days: true,
        useColors: true,
        primaryColor: true,
        secondaryColor: true,
        cardColor: true,
      },
    })
    if (!event) return respond({ message: invalidLink }, 403)

    if (body.action === 'inspect') return respond(await readAvailability(payload, event, booking))
    if (
      typeof body.day !== 'string' ||
      typeof body.slot !== 'string' ||
      !body.day ||
      !body.slot ||
      !Number.isSafeInteger(body.version) ||
      body.version < 0
    )
      return respond({ message: 'Selectează o zi și un interval.' }, 400)
    if (body.version !== (booking.operationVersion ?? 0))
      return respond({ message: 'Înscrierea a fost modificată. Alege din nou intervalul.' }, 409)
    if (body.day === booking.day && body.slot === booking.slot)
      return respond(bookingSummary(event, booking))

    const state = createEventOperationState()
    state.publicSlotChange = true
    state.expectedVersion = body.version
    state.reason = 'Participantul a schimbat intervalul.'
    try {
      const updated = await payload.update({
        collection: registrations,
        id: booking.id,
        data: { day: body.day, slot: body.slot },
        depth: 0,
        overrideAccess: true,
        context: { eventOperationState: state },
      })
      return respond(bookingSummary(event, updated))
    } finally {
      if (state.locked) await releaseEventOperation(payload, state)
    }
  } catch (error) {
    if (error instanceof APIError && [400, 409].includes(error.status))
      return respond({ message: error.message }, error.status)
    return respond({ message: 'Cererea nu a putut fi finalizată. Încearcă din nou.' }, 503)
  }
}
