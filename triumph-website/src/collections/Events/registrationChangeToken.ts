import { createHmac, timingSafeEqual } from 'node:crypto'
import type { EventRegistration } from '@/payload-types'
import { getRelationshipID } from '@/utilities/eventAccess'
import { registrationChangePath } from '@/utilities/eventRegistrationChange'
import { getServerSideURL } from '@/utilities/getURL'

const linkLifetime = 7 * 24 * 60 * 60
type Booking = Pick<EventRegistration, 'id' | 'event' | 'email'>

function sign(booking: Booking, expires: number, secret: string) {
  return createHmac('sha256', secret)
    .update(
      JSON.stringify([
        'event-slot-change-v1',
        booking.id,
        getRelationshipID(booking.event),
        booking.email,
        expires,
      ]),
    )
    .digest('base64url')
}

export function registrationChangeURL(
  booking: Booking,
  eventSlug: string,
  secret: string,
  now = Date.now(),
) {
  const expires = Math.floor(now / 1000) + linkLifetime
  const url = new URL(registrationChangePath(eventSlug), getServerSideURL())
  url.hash = `${booking.id}.${expires}.${sign(booking, expires, secret)}`
  return url.href
}

export function parseRegistrationChangeToken(token: unknown, now = Date.now()) {
  if (typeof token !== 'string') return null
  const parts = /^([a-f0-9]{24})\.(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(token)
  if (!parts) return null
  const [, id, expiry, signature] = parts
  const expires = Number(expiry)
  if (expires <= Math.floor(now / 1000)) return null
  return { id, expires, signature }
}

export function verifyRegistrationChangeToken(
  token: NonNullable<ReturnType<typeof parseRegistrationChangeToken>>,
  booking: Booking,
  secret: string,
) {
  return (
    token.id === booking.id &&
    Boolean(booking.email) &&
    timingSafeEqual(Buffer.from(token.signature), Buffer.from(sign(booking, token.expires, secret)))
  )
}
