import type { Block, Field, GroupField } from 'payload'
import { blocks } from 'payload/shared'
import { MAX_EVENT_GUESTS } from '@/utilities/eventPeople'

import {
  EVENT_FORM_FIELD_NAME,
  EVENT_FORM_FILE_TYPES,
  getEventSignupOptions,
  type EventSignupField,
} from '@/utilities/eventSignupForm'

const title: Field = { name: 'title', type: 'text', label: 'Titlu de secțiune', maxLength: 100 }
const description: Field = {
  name: 'description',
  type: 'textarea',
  label: 'Indicații',
  maxLength: 300,
}
const placeholder: Field = {
  name: 'placeholder',
  type: 'text',
  label: 'Text orientativ',
  maxLength: 150,
}

function question(
  slug: string,
  singular: string,
  fields: Field[] = [],
  defaultName?: string,
): Block {
  return {
    slug,
    labels: { singular, plural: singular },
    fields: [
      title,
      {
        type: 'row',
        fields: [
          {
            name: 'label',
            type: 'text',
            label: 'Etichetă',
            required: true,
            maxLength: 100,
            defaultValue: defaultName ? singular : undefined,
          },
          {
            name: 'name',
            type: 'text',
            label: 'Cheie pentru răspuns',
            required: true,
            maxLength: 48,
            defaultValue: defaultName,
            admin: { description: 'Exemplu: nume_complet. Păstrează cheia când schimbi eticheta.' },
          },
        ],
      },
      description,
      { name: 'required', type: 'checkbox', label: 'Obligatoriu', defaultValue: false },
      ...fields,
    ],
  }
}

const choiceFields: Field[] = [
  {
    name: 'useAgeOptions',
    type: 'checkbox',
    label: 'Folosește pentru categoria de vârstă',
    admin: { description: 'Adaugă opțiunile Minor și Major și transmite categoria la check-in.' },
  },
  {
    name: 'options',
    type: 'array',
    label: 'Opțiuni',
    maxRows: 30,
    admin: { condition: (_data, siblingData) => !siblingData.useAgeOptions },
    fields: [
      {
        type: 'row',
        fields: [
          { name: 'label', type: 'text', label: 'Etichetă', required: true, maxLength: 100 },
          { name: 'value', type: 'text', label: 'Valoare', required: true, maxLength: 100 },
        ],
      },
    ],
  },
]

export const eventRegistrationForm: GroupField = {
  name: 'registrationForm',
  type: 'group',
  label: false,
  fields: [
    { name: 'title', type: 'text', label: 'Titlul formularului', maxLength: 120 },
    { name: 'submitLabel', type: 'text', label: 'Textul butonului de trimitere', maxLength: 60 },
    {
      name: 'confirmationMessage',
      type: 'textarea',
      label: 'Mesaj după înscriere',
      maxLength: 500,
    },
    {
      name: 'fields',
      type: 'blocks',
      label: 'Câmpuri',
      maxRows: 30,
      admin: {
        description:
          'Poți schimba ordinea câmpurilor. Dacă lași lista goală, evenimentul folosește formularul standard. Selectorul de interval apare la început dacă nu adaugi un bloc Interval.',
        initCollapsed: true,
      },
      blocks: [
        question('eventEmail', 'Email', [
          placeholder,
          {
            name: 'sendConfirmation',
            type: 'checkbox',
            label: 'Destinatarul confirmării',
            admin: { description: 'Implicit, confirmarea folosește primul câmp Email.' },
          },
        ]),
        question('eventTelephone', 'Telefon', [placeholder]),
        question('eventText', 'Text', [
          placeholder,
          { name: 'multiline', type: 'checkbox', label: 'Text pe mai multe rânduri' },
          {
            name: 'participantField',
            type: 'select',
            label: 'Folosește și la check-in',
            options: [
              { label: 'Numele participantului', value: 'name' },
              { label: 'Mențiunea participantului', value: 'questions' },
            ],
          },
        ]),
        question('eventDate', 'Dată'),
        question('eventNumber', 'Număr', [
          placeholder,
          {
            type: 'row',
            fields: [
              { name: 'min', type: 'number', label: 'Minim' },
              { name: 'max', type: 'number', label: 'Maxim' },
            ],
          },
        ]),
        question(
          'eventGuests',
          'Număr de însoțitori',
          [
            {
              name: 'maxGuests',
              type: 'number',
              label: 'Număr maxim de însoțitori',
              min: 0,
              max: MAX_EVENT_GUESTS,
              defaultValue: MAX_EVENT_GUESTS,
              admin: { step: 1 },
            },
          ],
          'guests',
        ),
        question('eventFile', 'Fișier', [
          {
            name: 'fileTypes',
            type: 'select',
            label: 'Tipuri de fișiere acceptate',
            hasMany: true,
            options: [
              { label: 'PDF', value: EVENT_FORM_FILE_TYPES[0] },
              { label: 'JPEG', value: EVENT_FORM_FILE_TYPES[1] },
              { label: 'PNG', value: EVENT_FORM_FILE_TYPES[2] },
            ],
          },
          {
            name: 'maxSizeMB',
            type: 'number',
            label: 'Dimensiune maximă (MB)',
            defaultValue: 4,
            min: 1,
            max: 4,
            admin: {
              description: 'Toate fișierele unei înscrieri pot avea împreună cel mult 4 MB.',
            },
          },
        ]),
        question('eventSelect', 'Listă de opțiuni', choiceFields),
        question('eventCheckbox', 'Casetă de bifare'),
        question('eventRadio', 'Butoane radio', choiceFields),
        {
          slug: 'eventInterval',
          labels: { singular: 'Interval', plural: 'Intervale' },
          fields: [
            title,
            description,
            {
              name: 'dayLabel',
              type: 'text',
              label: 'Eticheta zilei',
              defaultValue: 'Zi',
              maxLength: 80,
            },
            {
              name: 'label',
              type: 'text',
              label: 'Eticheta intervalului',
              defaultValue: 'Interval',
              maxLength: 80,
            },
          ],
        },
      ],
      validate: async (value, options) => {
        const result = await blocks(value, options)
        if (result !== true || !Array.isArray(value)) return result
        return validateEventSignupFields(value as EventSignupField[])
      },
    },
  ],
}

function validateEventSignupFields(fields: EventSignupField[]) {
  const names = new Set<string>()
  const mapped = new Set<string>()
  for (const field of fields) {
    let purpose: string | null | undefined
    if (field.blockType === 'eventInterval') {
      purpose = 'interval'
    } else {
      if (typeof field.name !== 'string' || !EVENT_FORM_FIELD_NAME.test(field.name)) {
        return 'Cheile câmpurilor trebuie să înceapă cu o literă mică și să conțină numai litere mici, cifre, cratime sau liniuțe de subliniere.'
      }
      if (names.has(field.name)) return `Cheia „${field.name}” este folosită deja.`
      names.add(field.name)

      if (field.blockType === 'eventText') purpose = field.participantField
      if (field.blockType === 'eventEmail' && field.sendConfirmation) purpose = 'email'
      if (field.blockType === 'eventGuests') {
        purpose = 'guests'
        if (field.maxGuests != null && !Number.isInteger(field.maxGuests)) {
          return 'Numărul maxim de însoțitori trebuie să fie un număr întreg.'
        }
      }
      if (
        field.blockType === 'eventNumber' &&
        field.min != null &&
        field.max != null &&
        field.min > field.max
      ) {
        return `Valoarea minimă pentru „${field.label}” trebuie să fie mai mică sau egală cu maxima.`
      }

      if (field.blockType === 'eventSelect' || field.blockType === 'eventRadio') {
        if (field.useAgeOptions) purpose = 'ageGroup'
        const choices = getEventSignupOptions(field)
        if (choices.length === 0) return `Adaugă opțiuni pentru „${field.label}”.`
        const values = choices.map((option) => option.value?.trim())
        if (values.some((value) => !value) || new Set(values).size !== values.length) {
          return `Opțiunile pentru „${field.label}” trebuie să aibă valori unice.`
        }
      }
    }

    if (!purpose) continue
    if (mapped.has(purpose)) {
      if (purpose === 'interval') return 'Adaugă un singur selector de interval.'
      if (purpose === 'guests') return 'Adaugă un singur câmp pentru numărul de însoțitori.'
      return 'Un singur câmp poate fi folosit pentru fiecare rol al participantului.'
    }
    mapped.add(purpose)
  }

  return true
}
