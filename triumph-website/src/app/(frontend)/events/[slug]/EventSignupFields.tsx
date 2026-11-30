import {
  eventFormInputName,
  getEventSignupFileLimit,
  getEventSignupFileTypes,
  getEventSignupGuestLimit,
  getEventSignupOptions,
  type EventSignupField,
} from '@/utilities/eventSignupForm'

export const signupFieldClass =
  'min-w-0 w-full rounded-md border border-current/55 bg-[var(--signup-field-bg)] px-3 text-sm text-[var(--signup-field-fg)] placeholder:text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current'
export const signupOptionClass =
  'border-current/55 bg-[var(--signup-field-bg)] text-[var(--signup-field-fg)] hover:border-current'

type Question = Exclude<EventSignupField, { blockType: 'eventInterval' }>

export function EventSignupQuestion({
  field,
  onGuestCountChange,
}: {
  field: Question
  onGuestCountChange: (count: number) => void
}) {
  const name = eventFormInputName(field.name)
  const descriptionID = `${name}-description`
  const isGuestCount = field.blockType === 'eventGuests'
  const description =
    field.blockType === 'eventFile'
      ? [
          field.description,
          `Fișier de cel mult ${getEventSignupFileLimit(field) / (1024 * 1024)} MB.`,
        ]
          .filter(Boolean)
          .join(' ')
      : field.description || (isGuestCount ? 'Numără persoanele care vin cu tine.' : undefined)

  const inputProps = {
    id: name,
    name,
    required: Boolean(field.required),
    'aria-describedby': description ? descriptionID : undefined,
  }
  const label = (
    <>
      {field.label}
      {field.required && <span aria-hidden="true"> *</span>}
    </>
  )
  const help = description && (
    <p id={descriptionID} className="text-sm leading-6 whitespace-pre-line">
      {description}
    </p>
  )
  const title = field.title && <h3 className="text-lg font-bold">{field.title}</h3>

  if (field.blockType === 'eventRadio') {
    return (
      <div className="min-w-0 space-y-2">
        {title}
        <fieldset aria-describedby={inputProps['aria-describedby']} className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">{label}</legend>
          <div className="flex flex-wrap gap-2">
            {getEventSignupOptions(field).map((option) => (
              <label
                key={option.value}
                className={`flex min-h-11 min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-sm ${signupOptionClass}`}
              >
                <input
                  className="size-4 shrink-0 accent-current"
                  name={name}
                  required={inputProps.required}
                  type="radio"
                  value={option.value.trim()}
                />
                <span className="min-w-0 wrap-break-word">{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {help}
      </div>
    )
  }

  if (field.blockType === 'eventCheckbox') {
    return (
      <div className="min-w-0 space-y-2">
        {title}
        <label
          className={`flex min-h-11 items-start gap-3 rounded-md border px-3 py-2.5 text-sm font-semibold ${signupOptionClass}`}
        >
          <input
            {...inputProps}
            type="checkbox"
            className="mt-0.5 size-4 shrink-0 accent-current"
          />
          <span className="min-w-0 wrap-break-word">{label}</span>
        </label>
        {help}
      </div>
    )
  }

  return (
    <div className="min-w-0 space-y-2">
      {title}
      <label htmlFor={name} className="block text-sm font-semibold">
        {label}
      </label>
      {field.blockType === 'eventSelect' ? (
        <select {...inputProps} className={`h-11 ${signupFieldClass}`} defaultValue="">
          <option value="">Alege o opțiune</option>
          {getEventSignupOptions(field).map((option) => (
            <option key={option.value} value={option.value.trim()}>
              {option.label}
            </option>
          ))}
        </select>
      ) : field.blockType === 'eventFile' ? (
        <input
          {...inputProps}
          accept={getEventSignupFileTypes(field).join(',')}
          className={`min-h-11 py-2 file:mr-2 file:rounded-sm file:border-0 file:bg-transparent file:text-current file:font-bold ${signupFieldClass}`}
          type="file"
        />
      ) : field.blockType === 'eventText' && field.multiline ? (
        <textarea
          {...inputProps}
          className={`min-h-24 py-2 ${signupFieldClass}`}
          maxLength={2_000}
          placeholder={field.placeholder ?? undefined}
        />
      ) : field.blockType === 'eventGuests' ? (
        <input
          {...inputProps}
          className={`h-11 ${signupFieldClass}`}
          defaultValue={field.required ? undefined : 0}
          inputMode="numeric"
          max={getEventSignupGuestLimit(field)}
          min={0}
          step={1}
          type="number"
          onChange={(event) => onGuestCountChange(Number(event.currentTarget.value))}
        />
      ) : (
        <input
          {...inputProps}
          autoComplete={getAutocomplete(field)}
          className={`h-11 ${signupFieldClass}`}
          max={field.blockType === 'eventNumber' ? (field.max ?? undefined) : undefined}
          maxLength={field.blockType === 'eventEmail' ? 254 : 2_000}
          min={field.blockType === 'eventNumber' ? (field.min ?? undefined) : undefined}
          placeholder={'placeholder' in field ? (field.placeholder ?? undefined) : undefined}
          step={field.blockType === 'eventNumber' ? 'any' : undefined}
          type={inputTypes[field.blockType]}
        />
      )}
      {help}
    </div>
  )
}

const inputTypes = {
  eventDate: 'date',
  eventEmail: 'email',
  eventNumber: 'number',
  eventTelephone: 'tel',
  eventText: 'text',
} as const

function getAutocomplete(field: Question) {
  if (field.blockType === 'eventEmail') return 'email'
  if (field.blockType === 'eventTelephone') return 'tel'
  if (field.blockType === 'eventText' && field.participantField === 'name') return 'name'
  return undefined
}
