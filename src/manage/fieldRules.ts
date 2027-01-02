import type { Lang } from '../i18n'
import {
  afterError,
  arabicOnlyError,
  differentFromError,
  emailError,
  firstError,
  greaterThanError,
  lessThanError,
  integerError,
  latinOnlyError,
  maxLengthError,
  maxValueError,
  minLengthError,
  minValueError,
  numberError,
  patternError,
  percentError,
  phoneError,
  rangeError,
  requiredError,
  urlError,
  type Rule,
} from '../validation'

// One place that decides how a field is checked, so every screen checks its
// fields the same way and every message is worded the same way. A screen says
// what a field *is* (its kind, whether it is required, the limits the API
// enforces) and this module builds the rules from that.

export type FieldKind =
  | 'arabicText' // Arabic letters; a Latin name typed here is the error
  | 'latinText' // Latin letters; Arabic typed here is the error
  | 'text' // any script: addresses, descriptions, notes
  | 'phone'
  | 'email'
  | 'number' // a price or a fee: digits with an optional decimal part
  | 'integer' // a count: digits only
  | 'percent' // 0 to 100
  | 'url'
  | 'code' // a fixed shape the server accepts

export type FieldSpec = {
  /** The field's own label, so the message can name the field it is about. */
  label: string
  kind?: FieldKind
  required?: boolean
  minLength?: number
  maxLength?: number
  minValue?: number
  maxValue?: number
  /** A value that must be above this floor, not at it (an offer price over zero). */
  greaterThan?: number
  /** A value that must stay below this ceiling, not at it. */
  lessThan?: number
  /** A value that must sit inside this range, said as the range it must be in. */
  range?: [number, number]
  /** End of a range: the start field's value, which this must come after. */
  after?: string
  /** A value that must differ from another field (a window that cannot start and end together). */
  differentFrom?: string
  /** For `code`: the shape the API accepts. */
  pattern?: RegExp
  /** For `code`: what the code looks like, in words. */
  codeHint?: string
}

type Messages = {
  required: (label: string) => string
  arabicOnly: (label: string) => string
  latinOnly: (label: string) => string
  phone: string
  email: string
  number: string
  integer: string
  percent: string
  url: string
  minValue: (min: number) => string
  greaterThan: (min: number) => string
  lessThan: (max: number) => string
  range: (min: number, max: number, label: string) => string
  maxValue: (max: number) => string
  minLength: (min: number) => string
  maxLength: (max: number) => string
  after: string
  different: string
  code: (hint: string) => string
}

const AR: Messages = {
  required: (label) => `${label} مطلوب.`,
  arabicOnly: (label) => `${label} بالحروف العربية بس. شيل الحروف الإنجليزية.`,
  latinOnly: (label) => `${label} بالحروف الإنجليزية بس. شيل الحروف العربية.`,
  phone: 'رقم مصري من 11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015. مثال: 01012345678',
  email: 'بريد إلكتروني غير صحيح. اكتبه بالشكل ده: name@example.com',
  number: 'أرقام بس، من غير حروف. مثال: 25.50',
  integer: 'أرقام صحيحة من غير كسور. مثال: 3',
  percent: 'نسبة من 0 لـ 100. مثال: 15',
  url: 'رابط غير صحيح. لازم يبدأ بـ https://',
  minValue: (min) => `أقل قيمة مسموحة ${min}.`,
  greaterThan: (min) => `لازم تكون أكبر من ${min}.`,
  lessThan: (max) => `لازم تكون أقل من ${max}.`,
  range: (min, max, label) => `${label} من ${min} لـ ${max}.`,
  maxValue: (max) => `أكبر قيمة مسموحة ${max}.`,
  minLength: (min) => `على الأقل ${min} حروف.`,
  maxLength: (max) => `الحد الأقصى ${max} حرف. اختصر النص.`,
  after: 'لازم يكون بعد وقت البداية.',
  different: 'لازم يختلف عن وقت البداية.',
  code: (hint) => (hint ? `${hint}` : 'صيغة غير صحيحة.'),
}

const EN: Messages = {
  required: (label) => `${label} is required.`,
  arabicOnly: (label) => `${label} must be in Arabic letters. Remove the English letters.`,
  latinOnly: (label) => `${label} must be in English letters. Remove the Arabic letters.`,
  phone: 'An Egyptian number of 11 digits starting 010, 011, 012 or 015. Example: 01012345678',
  email: 'That is not an email address. Write it like name@example.com',
  number: 'Numbers only. Example: 25.50',
  integer: 'Whole numbers only, no decimals. Example: 3',
  percent: 'A percentage from 0 to 100. Example: 15',
  url: 'That is not a link. It has to start with https://',
  minValue: (min) => `The lowest allowed value is ${min}.`,
  greaterThan: (min) => `It has to be more than ${min}.`,
  lessThan: (max) => `It has to be less than ${max}.`,
  range: (min, max, label) => `${label} has to be between ${min} and ${max}.`,
  maxValue: (max) => `The highest allowed value is ${max}.`,
  minLength: (min) => `At least ${min} characters.`,
  maxLength: (max) => `At most ${max} characters. Shorten it.`,
  after: 'It has to come after the start time.',
  different: 'It has to differ from the start time.',
  code: (hint) => (hint ? `${hint}` : 'That format is not allowed.'),
}

export const fieldMessages: Record<Lang, Messages> = { ar: AR, en: EN }

export function fieldRules(spec: FieldSpec, lang: Lang): Rule[] {
  const m = fieldMessages[lang]
  const rules: Rule[] = []
  if (spec.required) rules.push(requiredError(m.required(spec.label)))
  switch (spec.kind) {
    case 'arabicText':
      rules.push(arabicOnlyError(m.arabicOnly(spec.label)))
      break
    case 'latinText':
      rules.push(latinOnlyError(m.latinOnly(spec.label)))
      break
    case 'phone':
      rules.push(phoneError(m.phone))
      break
    case 'email':
      rules.push(emailError(m.email))
      break
    case 'number':
      rules.push(numberError(m.number))
      break
    case 'integer':
      rules.push(integerError(m.integer))
      break
    case 'percent':
      rules.push(numberError(m.number), percentError(m.percent))
      break
    case 'url':
      rules.push(urlError(m.url))
      break
    case 'code':
      rules.push(patternError(spec.pattern ?? /^[A-Za-z0-9_-]+$/, m.code(spec.codeHint ?? '')))
      break
    case 'text':
    default:
      break
  }
  if (spec.minLength) rules.push(minLengthError(spec.minLength, m.minLength(spec.minLength)))
  if (spec.maxLength) rules.push(maxLengthError(spec.maxLength, m.maxLength(spec.maxLength)))
  if (spec.minValue !== undefined) rules.push(minValueError(spec.minValue, m.minValue(spec.minValue)))
  if (spec.greaterThan !== undefined) rules.push(greaterThanError(spec.greaterThan, m.greaterThan(spec.greaterThan)))
  if (spec.lessThan !== undefined) rules.push(lessThanError(spec.lessThan, m.lessThan(spec.lessThan)))
  if (spec.range !== undefined) rules.push(rangeError(spec.range[0], spec.range[1], m.range(spec.range[0], spec.range[1], spec.label)))
  if (spec.maxValue !== undefined) rules.push(maxValueError(spec.maxValue, m.maxValue(spec.maxValue)))
  if (spec.differentFrom !== undefined) rules.push(differentFromError(spec.differentFrom, m.different))
  if (spec.after !== undefined) rules.push(afterError(spec.after, m.after))
  return rules
}

/**
 * The save-refusal check: true when any field is wrong. Same rules the field
 * shows, so a save can never refuse something the form has not already flagged.
 */
export function invalidFields(...fields: [string, Rule[]][]): boolean {
  return fields.some(([value, rules]) => firstError(value, rules) !== null)
}
