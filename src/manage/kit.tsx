import { useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { SpinnerIcon } from '../icons'
import { liveError, type Rule } from '../validation'

// Small shared pieces for the management screens
export const INPUT =
  '!min-h-10 h-10 w-full rounded-xl border border-line bg-cream-50/40 px-3 text-[13.5px] text-ink-900 placeholder:text-ink-500/70 focus:border-brand-600 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 disabled:bg-cream-50 disabled:text-ink-500/60'

export const BTN_PRIMARY =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-[13px] font-bold text-white shadow-sm transition-colors hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 disabled:cursor-not-allowed disabled:bg-brand-600/45 disabled:text-white'

export const BTN_GHOST =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-stone-100 px-4 text-[13px] font-semibold text-ink-700 transition-colors hover:border-stone-400 hover:bg-stone-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 disabled:opacity-60'

// Editing is not an error and must not wear the error colour: a neutral
// outline keeps the red in this product meaning one thing.
export const BTN_EDIT =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line-strong bg-white px-4 text-[13px] font-bold text-ink-700 transition-colors hover:border-ink-500/40 hover:bg-cream-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 disabled:opacity-60'

export const BTN_POSITIVE =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-mint-600/30 bg-mint-100 px-4 text-[13px] font-bold text-[#176B4B] transition-colors hover:border-mint-600 hover:bg-mint-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-mint-100 disabled:opacity-60'

export const BTN_INFO =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 text-[13px] font-bold text-sky-700 transition-colors hover:border-sky-300 hover:bg-sky-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 disabled:opacity-60'

export const BTN_GOLD =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-gold-300 bg-gold-50 px-4 text-[13px] font-bold text-gold-800 transition-colors hover:border-gold-400 hover:bg-gold-200/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-200 disabled:opacity-60'

export function btnWarning(confirming = false): string {
  return `inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-4 text-[13px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:opacity-60 ${
    confirming
      ? 'border-amber-600 bg-amber-600 text-white hover:bg-amber-700'
      : 'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300 hover:bg-amber-100'
  }`
}

export function btnDanger(confirming = false): string {
  return `inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-4 text-[13px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-error-200 disabled:opacity-60 ${
    confirming
      ? 'border-error-600 bg-error-600 text-white hover:bg-error-700'
      : 'border-error-200 bg-error-50 text-error-700 hover:border-error-300 hover:bg-error-100'
  }`
}

export function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-ink-700">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-ink-500">{hint}</p>}
    </div>
  )
}

// One field, one behaviour, everywhere: the label, the input, the red border and
// the message under it are the same on every screen. The message is the one the
// shared rules produce, it is tied to the field with aria-describedby, and it
// lives in a polite live region so a screen reader reads it as it appears.
export const INVALID_FIELD =
  'aria-[invalid=true]:!border-error-600 aria-[invalid=true]:!bg-error-50 aria-[invalid=true]:!ring-2 aria-[invalid=true]:!ring-error-100'

const ERROR_TEXT = 'mt-1 block text-[11px] font-bold leading-relaxed text-error-700'

type FieldShell = {
  id: string
  label: string
  value: string
  rules?: Rule[]
  /** Show every error now: set after a save was refused. */
  showErrors?: boolean
  hint?: string
}

function useFieldError(id: string, value: string, rules: Rule[], showErrors: boolean, disabled: boolean) {
  const [blurred, setBlurred] = useState(false)
  const error = disabled ? null : liveError(value, rules, blurred || showErrors)
  const onBlur = () => setBlurred(true)
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [error ? errorId : null, !error && errorId ? hintId : null].filter(Boolean).join(' ') || undefined
  return { error, onBlur, errorId, hintId, describedBy }
}

export function ValidatedField({
  id,
  label,
  value,
  onChange,
  rules = [],
  showErrors = false,
  hint,
  inputClassName = INPUT,
  disabled,
  leading,
  ...input
}: FieldShell & { onChange: (value: string) => void; inputClassName?: string; leading?: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange' | 'className'>) {
  const { error, onBlur, errorId, hintId, describedBy } = useFieldError(id, value, rules, showErrors, Boolean(disabled))
  const inputEl = (
      <input
        {...input}
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${inputClassName} ${INVALID_FIELD}`}
      />
  )
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-ink-700">{label}</label>
      {leading ? <div className="relative">{leading}{inputEl}</div> : inputEl}
      <p id={errorId} aria-live="polite" className={error ? ERROR_TEXT : 'sr-only'}>{error ?? ''}</p>
      {!error && hint && <p id={hintId} className="mt-1 text-[11px] text-ink-500">{hint}</p>}
    </div>
  )
}

/**
 * A field in a row: the same red border and the same message, but the name comes
 * from aria-label instead of a visible label, so a builder row of name/price
 * inputs keeps its layout.
 */
export function ValidatedInlineField({
  id,
  label,
  value,
  onChange,
  rules = [],
  showErrors = false,
  inputClassName = INPUT,
  disabled,
  ...input
}: { id: string; label: string; value: string; onChange: (value: string) => void; rules?: Rule[]; showErrors?: boolean; inputClassName?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange' | 'className'>) {
  const { error, onBlur, errorId, describedBy } = useFieldError(id, value, rules, showErrors, Boolean(disabled))
  return (
    <div className="min-w-0">
      <input
        {...input}
        id={id}
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${inputClassName} ${INVALID_FIELD}`}
      />
      <p id={errorId} aria-live="polite" className={error ? ERROR_TEXT : 'sr-only'}>{error ?? ''}</p>
    </div>
  )
}

export function ValidatedTextArea({
  id,
  label,
  value,
  onChange,
  rules = [],
  showErrors = false,
  hint,
  inputClassName = INPUT,
  disabled,
  ...input
}: FieldShell & { onChange: (value: string) => void; inputClassName?: string } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id' | 'value' | 'onChange' | 'className'>) {
  const { error, onBlur, errorId, hintId, describedBy } = useFieldError(id, value, rules, showErrors, Boolean(disabled))
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-ink-700">{label}</label>
      <textarea
        {...input}
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${inputClassName} ${INVALID_FIELD}`}
      />
      <p id={errorId} aria-live="polite" className={error ? ERROR_TEXT : 'sr-only'}>{error ?? ''}</p>
      {!error && hint && <p id={hintId} className="mt-1 text-[11px] text-ink-500">{hint}</p>}
    </div>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 disabled:opacity-60 ${checked ? 'bg-mint-600' : 'bg-stone-300'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'start-[22px]' : 'start-0.5'}`} />
    </button>
  )
}

const PILL: Record<string, string> = {
  good: 'bg-mint-100 text-[#176B4B]',
  gold: 'bg-gold-50 text-gold-800',
  muted: 'bg-stone-100 text-ink-500',
  bad: 'bg-error-50 text-error-700',
}

export function Pill({ tone, children }: { tone: keyof typeof PILL; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${PILL[tone]}`}>{children}</span>
}

export function LoadingPanel({ text }: { text: string }) {
  return (
    <div role="status" aria-live="polite" className="dashboard-panel flex items-center gap-3 p-6 text-[13px] font-semibold text-ink-500">
      <SpinnerIcon className="h-5 w-5 text-brand-600" />
      {text}
    </div>
  )
}

export function ErrorPanel({ text, retry, onRetry }: { text: string; retry: string; onRetry: () => void }) {
  return (
    <div role="alert" className="dashboard-panel flex flex-wrap items-center justify-between gap-3 p-6 text-[13px] font-semibold text-error-700">
      <span>{text}</span>
      <button type="button" onClick={onRetry} className="inline-flex min-h-9 items-center rounded-xl bg-brand-600 px-4 text-xs font-bold text-white transition-colors hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">
        {retry}
      </button>
    </div>
  )
}

export function EmptyPanel({ text }: { text: string }) {
  return <p className="dashboard-panel p-6 text-center text-[13px] font-semibold text-ink-500">{text}</p>
}

// ISO UTC <-> value of <input type="datetime-local"> (local time, no zone)
export function toLocalInput(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function fromLocalInput(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}
