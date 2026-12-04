'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Trash2, X } from 'lucide-react'

import type { ManagedEvent, ManagedRegistration } from './ProjectManagerDashboard'
import { CapacityOverrideFields, capacityIssue } from './CapacityOverrideFields'
import { usePaymentDialogFocus } from './EventPaymentFields'
import { MAX_EVENT_GUESTS } from '@/utilities/eventPeople'

export type RegistrationEdit = {
  ageGroup: string | null
  capacityOverrideReason: string
  dayId: string
  guests: number
  slotId: string
  status: string
  name?: string
  email?: string
  phone?: string
  questions?: string
  donation?: string
  consumptionAmount?: string | null
}

const fieldClass = 'grid min-w-0 content-start gap-1.5 text-sm font-semibold text-[#344054]'
const inputClass =
  'min-h-11 w-full min-w-0 rounded-lg border border-[#d7dde6] bg-white px-3 py-2 text-base text-[#152039] outline-none focus:border-accent focus:ring-2 focus:ring-accent/20'
const secondaryClass =
  'min-h-11 rounded-lg border border-[#d7dde6] bg-white px-4 text-sm font-bold text-[#344054] hover:bg-[#f5f7fa] disabled:opacity-60'
const deleteClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-60'

export function RegistrationEditor({
  event,
  registration,
  showPersonalData,
  saving,
  deleting,
  error,
  onClose,
  onSave,
  onDelete,
}: {
  event: ManagedEvent
  registration: ManagedRegistration
  showPersonalData: boolean
  saving: boolean
  deleting: boolean
  error?: string
  onClose: () => void
  onSave: (values: RegistrationEdit) => void
  onDelete: () => void
}) {
  const formRef = usePaymentDialogFocus()
  const deleteTriggerRef = useRef<HTMLButtonElement>(null)
  const deleteRef = useRef<HTMLButtonElement>(null)
  const restoreDeleteFocus = useRef(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [shift, setShift] = useState(`${registration.day}:${registration.slot}`)
  const [guests, setGuests] = useState(String(registration.guests ?? 0))
  const [reason, setReason] = useState('')
  const busy = saving || deleting
  const cancelled = registration.status === 'cancelled'
  const shifts = event.days.flatMap((day) =>
    day.slots.map((slot) => ({
      value: `${day.id}:${slot.id}`,
      label: `${day.label} · ${slot.label}`,
      dayId: day.id,
      slotId: slot.id,
    })),
  )
  const selected = shifts.find((option) => option.value === shift)
  const issue = capacityIssue(
    event,
    selected?.dayId ?? '',
    selected?.slotId ?? '',
    Number(guests),
    registration,
  )
  const originalClosed = Boolean(
    event.serverData?.shifts.find(
      (item) => item.day === registration.day && item.slot === registration.slot,
    )?.closing,
  )
  const canSave =
    selected && !originalClosed && !issue.closed && (!issue.exceeds || reason.trim().length >= 5)

  function dismissDelete() {
    restoreDeleteFocus.current = true
    setConfirmDelete(false)
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || busy) return
      if (confirmDelete) dismissDelete()
      else onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [busy, confirmDelete, onClose])

  useEffect(() => {
    if (confirmDelete) deleteRef.current?.focus()
    else if (restoreDeleteFocus.current) {
      deleteTriggerRef.current?.focus()
      restoreDeleteFocus.current = false
    }
  }, [confirmDelete])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || confirmDelete || cancelled || !canSave) return

    const form = new FormData(event.currentTarget)
    const values: RegistrationEdit = {
      ageGroup: String(form.get('ageGroup') || '') || null,
      capacityOverrideReason: reason.trim(),
      dayId: selected.dayId,
      guests: Number(guests),
      slotId: selected.slotId,
      status: String(form.get('status')),
    }
    for (const field of [
      'name',
      'email',
      'phone',
      'questions',
      'donation',
      'consumptionAmount',
    ] as const) {
      const current = form.get(field)
      if (typeof current !== 'string' || current === String(registration[field] ?? '')) continue
      if (field === 'consumptionAmount') values[field] = current || null
      else values[field] = current
    }
    onSave(values)
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-[#09101f]/65 sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <form
        ref={formRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="registration-editor-title"
        aria-busy={busy}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-2xl bg-white text-[#152039] shadow-2xl sm:rounded-2xl"
        onSubmit={submit}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#e7ebf0] px-4 py-4 sm:px-6">
          <h2 id="registration-editor-title" className="self-center text-xl font-bold">
            Editează înscrierea
          </h2>
          <button
            type="button"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-[#536071] hover:bg-[#f2f4f7] disabled:opacity-60"
            aria-label="Închide"
            disabled={busy}
            onClick={onClose}
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          {error && (
            <p role="alert" className="mb-4 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}
          {confirmDelete && !cancelled && (
            <div role="status" className="space-y-1 rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {showPersonalData && <p className="font-bold wrap-break-word">{registration.name}</p>}
              <p>
                Înscrierea va fi eliminată din lista de check-in, iar locurile rezervate vor fi
                eliberate. Încasările rămân în istoric.
              </p>
            </div>
          )}
          <fieldset
            className={confirmDelete || cancelled ? 'hidden' : 'grid min-w-0 grid-cols-2 gap-3'}
            disabled={busy || confirmDelete || cancelled}
          >
            {showPersonalData && (
              <>
                <label className={`${fieldClass} col-span-2`}>
                  Nume
                  <input
                    className={inputClass}
                    name="name"
                    defaultValue={registration.name}
                    maxLength={160}
                    required
                  />
                </label>
                <label className={`${fieldClass} col-span-2 sm:col-span-1`}>
                  Email
                  <input
                    className={inputClass}
                    name="email"
                    type="email"
                    defaultValue={registration.email}
                  />
                </label>
                <label className={`${fieldClass} col-span-2 sm:col-span-1`}>
                  Telefon
                  <input
                    className={inputClass}
                    name="phone"
                    type="tel"
                    defaultValue={registration.phone}
                    maxLength={50}
                  />
                </label>
              </>
            )}
            <label className={`${fieldClass} col-span-2`}>
              Tură
              <select
                className={inputClass}
                value={shift}
                onChange={(event) => {
                  setShift(event.target.value)
                  setReason('')
                }}
              >
                {!selected && (
                  <option value={shift} disabled>
                    Tura inițială nu mai există
                  </option>
                )}
                {shifts.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={fieldClass}>
              Însoțitori
              <input
                className={inputClass}
                type="number"
                min={0}
                max={MAX_EVENT_GUESTS}
                step={1}
                required
                value={guests}
                onChange={(event) => setGuests(event.target.value)}
              />
            </label>
            <label className={fieldClass}>
              Status
              <select className={inputClass} name="status" defaultValue={registration.status}>
                <option value="registered">În așteptare</option>
                <option value="absent">Absent</option>
                {registration.status === 'present' && <option value="present">Prezent</option>}
              </select>
            </label>
            <label className={`${fieldClass} col-span-2`}>
              Categorie de vârstă
              <select
                className={inputClass}
                name="ageGroup"
                defaultValue={registration.ageGroup ?? ''}
              >
                <option value="">Nespecificată</option>
                <option value="minor">Minor — sub 18 ani</option>
                <option value="adult">Major — 18+</option>
              </select>
            </label>
            <label className={fieldClass}>
              Donație (RON)
              <input
                className={inputClass}
                type="number"
                name="donation"
                defaultValue={registration.donation}
                min={0}
                max={1_000_000}
                step="0.01"
                required
              />
            </label>
            <label className={fieldClass}>
              Consumație (RON)
              <input
                className={inputClass}
                type="number"
                name="consumptionAmount"
                defaultValue={registration.consumptionAmount ?? ''}
                min={0}
                max={1_000_000}
                step="0.01"
              />
            </label>
            {showPersonalData && (
              <label className={`${fieldClass} col-span-2`}>
                Mențiune
                <textarea
                  className={inputClass}
                  name="questions"
                  defaultValue={registration.questions ?? ''}
                  rows={2}
                />
              </label>
            )}
            {(selected || originalClosed) && (
              <div className="col-span-2">
                <CapacityOverrideFields
                  issue={{ ...issue, closed: issue.closed || originalClosed }}
                  manager
                  reason={reason}
                  onChange={setReason}
                  disabled={busy}
                />
              </div>
            )}
          </fieldset>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-[#e7ebf0] bg-[#fafbfc] px-4 py-4 sm:px-6">
          {!confirmDelete && !cancelled && (
            <button
              ref={deleteTriggerRef}
              type="button"
              className={`${deleteClass} mr-auto`}
              disabled={busy || originalClosed}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4" aria-hidden />
              Șterge
            </button>
          )}
          <button
            type="button"
            className={secondaryClass}
            disabled={busy}
            onClick={confirmDelete && !cancelled ? dismissDelete : onClose}
          >
            {cancelled ? 'Închide' : 'Renunță'}
          </button>
          {confirmDelete && !cancelled ? (
            <button
              ref={deleteRef}
              type="button"
              className={deleteClass}
              disabled={busy || originalClosed}
              onClick={onDelete}
            >
              {deleting ? 'Se șterge…' : 'Confirmă ștergerea'}
            </button>
          ) : (
            !cancelled && (
              <button
                type="submit"
                className="min-h-11 rounded-lg bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                disabled={busy || !canSave}
              >
                {saving ? 'Se salvează…' : 'Salvează'}
              </button>
            )
          )}
        </div>
      </form>
    </div>
  )
}
