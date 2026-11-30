import { APIError, type Field, type PayloadHandler, type PayloadRequest } from 'payload'

import { canCheckInEvent, getRelationshipID } from '@/utilities/eventAccess'
import { eventModel, mongoID } from '@/utilities/eventMongo'
import {
  EVENT_FORM_FIELD_NAME,
  EVENT_FORM_FILE_BYTES,
  eventFormInputName,
  getEventSignupFileLimit,
  getEventSignupFileTypes,
  getEventSignupGuestLimit,
  getEventSignupOptions,
  UNNAMED_EVENT_PARTICIPANT,
  type EventSignupAnswer,
  type EventSignupField,
} from '@/utilities/eventSignupForm'

export const registrationAnswerFields: Field[] = [
  {
    name: 'formAnswers',
    type: 'array',
    label: 'Răspunsuri la formular',
    admin: { readOnly: true, initCollapsed: true, condition: (data) => !!data.formAnswers?.length },
    fields: [
      { name: 'field', type: 'text', label: 'Cheie', required: true },
      { name: 'label', type: 'text', label: 'Etichetă', required: true },
      { name: 'value', type: 'textarea', label: 'Răspuns', required: true },
      { name: 'displayValue', type: 'text', label: 'Răspuns afișat' },
      { name: 'isFile', type: 'checkbox', label: 'Fișier' },
    ],
  },
  {
    // Bytes are saved in the same DB write as the registration, including on standalone MongoDB.
    // Only the authorized attachment endpoint reads this field.
    name: 'formFiles',
    type: 'array',
    hidden: true,
    access: { read: () => false },
    fields: [
      { name: 'field', type: 'text', required: true },
      { name: 'filename', type: 'text', required: true },
      { name: 'data', type: 'text', required: true },
    ],
  },
]

type RegistrationFile = { field: string; filename: string; data: string }
type InputField = Exclude<EventSignupField, { blockType: 'eventInterval' }>

export function readEventFormSubmission(
  fields: EventSignupField[],
  values: unknown,
  files: PayloadRequest['files'] = {},
) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) {
    throw new APIError('Reîncarcă formularul și completează câmpurile evenimentului.', 400)
  }

  const inputs = fields.filter((field): field is InputField => field.blockType !== 'eventInterval')
  const answerFields = new Set(
    inputs.filter((field) => field.blockType !== 'eventFile').map((field) => field.name),
  )
  const uploadFields = new Set(
    inputs
      .filter((field) => field.blockType === 'eventFile')
      .map((field) => eventFormInputName(field.name)),
  )
  if (
    Object.keys(values).some((key) => !answerFields.has(key)) ||
    Object.keys(files).some((key) => !uploadFields.has(key))
  ) {
    throw new APIError('Formularul s-a modificat. Reîncarcă pagina și încearcă din nou.', 409)
  }

  const formAnswers: EventSignupAnswer[] = []
  const formFiles: RegistrationFile[] = []
  let totalFileSize = 0
  const contactEmail =
    inputs.find((field) => field.blockType === 'eventEmail' && field.sendConfirmation) ??
    inputs.find((field) => field.blockType === 'eventEmail')
  const contactPhone = inputs.find((field) => field.blockType === 'eventTelephone')
  let name: string | null = null
  let email: string | null = null
  let phone: string | null = null
  let questions: string | null = null
  let ageGroup: 'minor' | 'adult' | null = null
  let registeredGuests: number | undefined

  for (const field of inputs) {
    const answer = { field: field.name, label: field.label }
    if (field.blockType === 'eventFile') {
      const file = files[eventFormInputName(field.name)]
      if (!file) {
        if (field.required) throw fieldError(field, 'Adaugă un fișier.')
        continue
      }
      if (Array.isArray(file)) throw fieldError(field, 'Adaugă un singur fișier.')
      const size = file.data.length
      totalFileSize += size
      if (totalFileSize > EVENT_FORM_FILE_BYTES) {
        throw new APIError('Fișierele unei înscrieri pot avea împreună cel mult 4 MB.', 400)
      }
      if (size > getEventSignupFileLimit(field)) throw fieldError(field, 'Fișierul este prea mare.')
      const type = detectFileType(file.data)
      if (!type || !getEventSignupFileTypes(field).includes(type)) {
        throw fieldError(field, 'Tipul fișierului nu este acceptat.')
      }

      const filename =
        file.name
          .split(/[\\/]/)
          .pop()
          ?.replace(/[\u0000-\u001f\u007f]/g, '')
          .trim()
          .slice(0, 180) || 'Fișier'
      formFiles.push({ field: field.name, filename, data: file.data.toString('base64') })
      formAnswers.push({ ...answer, value: filename, isFile: true })
      continue
    }

    const raw = Object.hasOwn(values, field.name)
      ? (values as Record<string, unknown>)[field.name]
      : undefined
    if (field.blockType === 'eventCheckbox') {
      if (raw !== undefined && typeof raw !== 'boolean') throw fieldError(field, 'Răspuns invalid.')
      if (field.required && raw !== true) throw fieldError(field, 'Bifează această opțiune.')
      formAnswers.push({
        ...answer,
        value: raw === true ? 'true' : 'false',
        displayValue: raw === true ? 'Da' : 'Nu',
      })
      continue
    }

    if (raw !== undefined && typeof raw !== 'string') throw fieldError(field, 'Răspuns invalid.')
    const value = raw?.trim()
    if (field.blockType === 'eventGuests') {
      if (!value && field.required) throw fieldError(field, 'Completează acest câmp.')
      const guests = value ? Number(value) : 0
      const limit = getEventSignupGuestLimit(field)
      if (!Number.isInteger(guests) || guests < 0 || guests > limit) {
        throw fieldError(field, `Introdu un număr întreg între 0 și ${limit}.`)
      }
      registeredGuests = guests
      formAnswers.push({ ...answer, value: String(guests) })
      continue
    }

    if (!value) {
      if (field.required) throw fieldError(field, 'Completează acest câmp.')
      continue
    }
    if (value.length > 2_000)
      throw fieldError(field, 'Răspunsul poate avea cel mult 2.000 de caractere.')

    let displayValue: string | undefined
    switch (field.blockType) {
      case 'eventEmail':
        if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          throw fieldError(field, 'Introdu o adresă de email validă.')
        }
        if (field === contactEmail) email = value.toLowerCase()
        break
      case 'eventTelephone':
        if (!/^\+?[\d().\s-]+$/.test(value) || !/^\d{6,15}$/.test(value.replace(/\D/g, ''))) {
          throw fieldError(field, 'Introdu un număr de telefon valid.')
        }
        if (field === contactPhone) phone = value
        break
      case 'eventText':
        if (field.participantField === 'name') name = value
        if (field.participantField === 'questions') questions = value
        break
      case 'eventDate': {
        const date = new Date(value)
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          !Number.isFinite(date.getTime()) ||
          date.toISOString().slice(0, 10) !== value
        ) {
          throw fieldError(field, 'Introdu o dată validă.')
        }
        const [year, month, day] = value.split('-')
        displayValue = `${day}.${month}.${year}`
        break
      }
      case 'eventNumber': {
        const number = Number(value)
        if (
          !/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ||
          !Number.isFinite(number) ||
          (field.min != null && number < field.min) ||
          (field.max != null && number > field.max)
        )
          throw fieldError(field, 'Introdu un număr valid în limitele afișate.')
        break
      }
      case 'eventSelect':
      case 'eventRadio': {
        const selected = getEventSignupOptions(field).find(
          (option) => option.value.trim() === value,
        )
        if (!selected) throw fieldError(field, 'Alege o opțiune disponibilă.')
        displayValue = selected.label
        if (field.useAgeOptions && (value === 'minor' || value === 'adult')) ageGroup = value
        break
      }
    }

    formAnswers.push({ ...answer, value, displayValue })
  }

  return {
    ageGroup,
    email,
    formAnswers,
    formFiles,
    ...(registeredGuests === undefined ? {} : { guests: registeredGuests, registeredGuests }),
    name: name || email || UNNAMED_EVENT_PARTICIPANT,
    phone,
    questions,
  }
}

function fieldError(field: InputField, message: string) {
  return new APIError(`${field.label}: ${message}`, 400)
}

function detectFileType(data: Buffer) {
  if (data.subarray(0, 5).toString() === '%PDF-') return 'application/pdf'
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png'
  }
  return null
}

export const downloadEventRegistrationFile: PayloadHandler = async (req) => {
  const { id, field } = req.routeParams ?? {}
  const notFound = () => new Response(null, { status: 404 })
  if (!req.user) return new Response(null, { status: 401 })
  if (
    typeof id !== 'string' ||
    !/^[a-f0-9]{24}$/i.test(id) ||
    typeof field !== 'string' ||
    !EVENT_FORM_FIELD_NAME.test(field)
  ) {
    return notFound()
  }

  // Authorize using event membership before loading the requested file bytes.
  const {
    docs: [registration],
  } = await req.payload.find({
    collection: 'event-registrations',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    select: { event: true },
    where: { id: { equals: id } },
  })
  if (!registration) return notFound()
  const eventId = getRelationshipID(registration.event)
  if (!eventId) return notFound()
  const {
    docs: [event],
  } = await req.payload.find({
    collection: 'events',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    select: { coordonators: true, checkInMembers: true },
    where: { id: { equals: eventId } },
  })
  if (!event || !canCheckInEvent(event, req.user)) return notFound()

  const row = await eventModel(req.payload, 'event-registrations')
    .findOne(
      { _id: mongoID(req.payload, 'event-registrations', '_id', id), 'formFiles.field': field },
      { _id: 0, formFiles: { $elemMatch: { field } } },
    )
    .lean<{ formFiles?: RegistrationFile[] }>()
  const file = row?.formFiles?.[0]
  if (!file) return notFound()

  const filename = encodeURIComponent(file.filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16)}`,
  )
  return new Response(new Uint8Array(Buffer.from(file.data, 'base64')), {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename*=UTF-8''${filename}`,
      'Content-Type': 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
