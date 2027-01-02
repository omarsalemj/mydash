// Live field validation: the framework-free core.
//
// Nothing in this file knows about a particular app, theme or store. Copy the
// `validation/` folder into any React project and it works; the only styling it
// contributes is the fixed error palette below, which uses CSS-variable
// fallbacks so it does not depend on any Tailwind theme being configured.
//
// A rule answers one question about the value typed so far: is it wrong, and
// which message says why. A field is judged on every keystroke - the message and
// the border change the moment what is typed stops being right - so nothing is
// deferred to blur. `strict` exists for callers that want the gentler reading of
// a value that is only complete at the end (a phone number mid-word); the
// dashboard does not: it judges strictly from the first character.

export type Rule<T extends string = string> = (value: string, strict?: boolean) => T | null

export function requiredError<T extends string>(message: T): Rule<T> {
  return (value) => (value.trim() ? null : message)
}

// Deliberately loose: it catches a missing @ or domain without rejecting the
// addresses real people type. The server stays the authority on deliverability.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function emailError<T extends string>(message: T): Rule<T> {
  return (value) => (value.trim() && !EMAIL.test(value.trim()) ? message : null)
}

export function minLengthError<T extends string>(length: number, message: T): Rule<T> {
  return (value) => (value.length > 0 && value.length < length ? message : null)
}

export function maxLengthError<T extends string>(length: number, message: T): Rule<T> {
  return (value) => (value.length > length ? message : null)
}

// Letters from the other script are what a wrong-language name looks like: a
// Latin name typed into an Arabic field, or Arabic typed into an English one.
// Digits, spaces and punctuation stay legal, so "Burger 200" passes an English
// field and "برجر ٢٠٠" passes an Arabic one.
const LATIN_LETTER = /[A-Za-z]/
const ARABIC_LETTER = /[\u0600-\u06FF]/

export function arabicOnlyError<T extends string>(message: T): Rule<T> {
  return (value) => (LATIN_LETTER.test(value) ? message : null)
}

export function latinOnlyError<T extends string>(message: T): Rule<T> {
  return (value) => (ARABIC_LETTER.test(value) ? message : null)
}

// An Egyptian number: a mobile on 010/011/012/015 plus eight digits, a landline,
// or a full international number. With `strict` false an unfinished number that
// could still grow into one of those passes, for callers that want that.
const EG_MOBILE = /^(?:\+?20|0020|0)?1[0125]\d{8}$/
const EG_LANDLINE = /^(?:\+?20|0020|0)?[2-9]\d{7,8}$/
const EG_MOBILE_TYPING = /^(?:\+?20|0020|0)?(?:1(?:[0125]\d{0,8})?|[2-9]\d{0,9})?$/
const INTERNATIONAL = /^\+\d{8,15}$/
const INTERNATIONAL_TYPING = /^\+\d{0,15}$/

export function phoneError<T extends string>(message: T): Rule<T> {
  return (value, strict = true) => {
    const compact = value.replace(/[\s\-()]/g, '')
    if (!compact) return null
    if (EG_MOBILE.test(compact) || EG_LANDLINE.test(compact) || INTERNATIONAL.test(compact)) return null
    if (!strict && (EG_MOBILE_TYPING.test(compact) || INTERNATIONAL_TYPING.test(compact))) return null
    return message
  }
}

// A number being typed: digits, one optional decimal point, an optional minus.
// "1." and "" are not errors yet; "1.2.3" and "12a" are.
const DECIMAL_TYPING = /^-?\d*\.?\d*$/
const INTEGER_TYPING = /^-?\d*$/

function numeric(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

export function numberError<T extends string>(message: T): Rule<T> {
  return (value) => (value.trim() === '' || DECIMAL_TYPING.test(value.trim()) ? null : message)
}

export function integerError<T extends string>(message: T): Rule<T> {
  return (value) => (value.trim() === '' || INTEGER_TYPING.test(value.trim()) ? null : message)
}

export function minValueError<T extends string>(min: number, message: T): Rule<T> {
  return (value) => {
    const parsed = numeric(value)
    return parsed !== null && parsed < min ? message : null
  }
}

/** A value that must be above a floor, not just at it: an offer price over zero. */
export function greaterThanError<T extends string>(min: number, message: T): Rule<T> {
  return (value) => {
    const parsed = numeric(value)
    return parsed !== null && parsed <= min ? message : null
  }
}

/** A value that must stay below a ceiling, not just at it (a daily percentage under 100). */
export function lessThanError<T extends string>(max: number, message: T): Rule<T> {
  return (value) => {
    const parsed = numeric(value)
    return parsed !== null && parsed >= max ? message : null
  }
}

export function maxValueError<T extends string>(max: number, message: T): Rule<T> {
  return (value) => {
    const parsed = numeric(value)
    return parsed !== null && parsed > max ? message : null
  }
}

/** A number that has to sit inside a range, worded as the range it must be in. */
export function rangeError<T extends string>(min: number, max: number, message: T): Rule<T> {
  return (value) => {
    const parsed = numeric(value)
    return parsed !== null && (parsed < min || parsed > max) ? message : null
  }
}

/** A percentage: a number from 0 to 100. */
export function percentError<T extends string>(message: T): Rule<T> {
  return (value) => {
    const parsed = numeric(value)
    return parsed !== null && (parsed < 0 || parsed > 100) ? message : null
  }
}

const URL_SHAPE = /^https?:\/\/[^\s/$.?#][^\s]*$/i

export function urlError<T extends string>(message: T): Rule<T> {
  return (value) => (value.trim() === '' || URL_SHAPE.test(value.trim()) ? null : message)
}

/** A value that must match a shape the server accepts (a code, a handle). */
export function patternError<T extends string>(pattern: RegExp, message: T): Rule<T> {
  return (value) => (value.trim() === '' || pattern.test(value.trim()) ? null : message)
}

/**
 * The end of a range: it must come after the start. `HH:MM` and
 * `YYYY-MM-DDTHH:MM` both compare correctly as strings, so the same rule covers
 * opening hours and date ranges.
 */
export function afterError<T extends string>(start: string, message: T): Rule<T> {
  return (value) => {
    if (!start.trim() || !value.trim()) return null
    return value > start ? null : message
  }
}

/** A value that must not repeat another field's value (a window that starts and ends at once). */
export function differentFromError<T extends string>(other: string, message: T): Rule<T> {
  return (value) => (other.trim() && value.trim() && value.trim() === other.trim() ? message : null)
}

function evaluate<T extends string>(value: string, rules: Rule<T>[], strict: boolean): T | null {
  for (const rule of rules) {
    const error = rule(value, strict)
    if (error) return error
  }
  return null
}

/** The first failing rule, judged strictly: the save-refusal check. */
export function firstError<T extends string>(value: string, rules: Rule<T>[]): T | null {
  return evaluate(value, rules, true)
}

/**
 * The error to show right now.
 *
 * Every keystroke is judged strictly, so a Latin letter in an Arabic name, a
 * phone that cannot be Egyptian, a price that is not a number or an email
 * without an @ is flagged and worded the moment it is typed, and the message
 * replaces itself as the value improves. The one thing held back is the
 * required error on a field that is still empty and has never been touched, so a
 * fresh form does not open covered in red; a submit marks every field touched
 * and shows them all.
 */
export function liveError<T extends string>(
  value: string,
  rules: Rule<T>[],
  touched: boolean,
): T | null {
  const error = evaluate(value, rules, true)
  if (!error) return null
  if (touched) return error
  return value.trim() ? error : null
}

/** True while the field is wrong and the error is showing. */
export function isFieldInvalid<T extends string>(
  value: string,
  rules: Rule<T>[],
  touched: boolean,
): boolean {
  return liveError(value, rules, touched) !== null
}

/**
 * The one error palette. A host app can override these variables, but it never
 * has to: the fallbacks are the standard error red, so an error looks like an
 * error in a project with no theme at all.
 */
export const ERROR_PALETTE = {
  50: '#FEF2F2',
  100: '#FEE2E2',
  200: '#FECACA',
  300: '#FCA5A5',
  600: '#DC2626',
  700: '#B91C1C',
} as const

export const errorColor = (shade: keyof typeof ERROR_PALETTE) =>
  `var(--c-error-${shade}, ${ERROR_PALETTE[shade]})`

// Tailwind arbitrary values, so the classes survive without any theme config.
export const FIELD_INPUT =
  'block w-full min-w-0 rounded-xl border border-[color:var(--c-line-strong,#D9C9B5)] bg-white px-4 py-3 text-start text-base outline-none transition-colors ' +
  'aria-[invalid=true]:border-[color:var(--c-error-600,#DC2626)] aria-[invalid=true]:bg-[color:var(--c-error-50,#FEF2F2)] ' +
  'aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-[color:var(--c-error-200,#FECACA)]'

export const FIELD_MESSAGE =
  'mt-2 flex items-start gap-1.5 text-sm leading-relaxed text-[color:var(--c-error-600,#DC2626)]'

export const FIELD_LABEL = 'mb-2 block text-sm font-bold'
