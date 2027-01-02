import { describe, expect, it } from 'vitest'
import {
  afterError,
  arabicOnlyError,
  differentFromError,
  emailError,
  firstError,
  integerError,
  latinOnlyError,
  liveError,
  maxLengthError,
  maxValueError,
  minLengthError,
  minValueError,
  numberError,
  patternError,
  percentError,
  phoneError,
  requiredError,
  urlError,
} from './index'

describe('script rules', () => {
  it('refuses a Latin name in an Arabic field and Arabic in an English field', () => {
    const arabic = [arabicOnlyError('arabic')]
    const latin = [latinOnlyError('latin')]
    expect(firstError('Ahmed Ali', arabic)).toBe('arabic')
    expect(firstError('أحمد علي', arabic)).toBeNull()
    expect(firstError('برجر ٢٠٠', arabic)).toBeNull()
    expect(firstError('برجر 200', arabic)).toBeNull()
    expect(firstError('Ahmed Ali', latin)).toBeNull()
    expect(firstError('برجر', latin)).toBe('latin')
    expect(firstError('Burger 200', latin)).toBeNull()
  })
})

describe('phone', () => {
  const rules = [phoneError('phone')]

  it('accepts Egyptian mobiles in the forms people type', () => {
    for (const value of ['01012345678', '01112345678', '01212345678', '01512345678', '+201012345678', '010 1234 5678', '010-1234-5678']) {
      expect(firstError(value, rules)).toBeNull()
    }
  })

  it('accepts a landline and a full international number', () => {
    expect(firstError('0223456789', rules)).toBeNull()
    expect(firstError('+447911123456', rules)).toBeNull()
  })

  it('refuses a number that cannot be Egyptian', () => {
    expect(firstError('01312345678', rules)).toBe('phone')
    expect(firstError('0101234567', rules)).toBe('phone')
    expect(firstError('hello', rules)).toBe('phone')
  })

  it('flags an unfinished number on the keystroke that leaves it unfinished', () => {
    expect(liveError('010', rules, false)).toBe('phone')
    expect(liveError('0101234', rules, false)).toBe('phone')
    expect(liveError('01012345678', rules, false)).toBeNull()
  })

  it('can still read a half-typed number leniently when a caller asks it to', () => {
    expect(phoneError('phone')('010', false)).toBeNull()
    expect(phoneError('phone')('010', true)).toBe('phone')
  })

  it('reports a wrong number immediately, even mid-typing', () => {
    expect(liveError('01312345678', rules, false)).toBe('phone')
  })

  it('leaves an empty field to the required rule', () => {
    expect(liveError('', rules, false)).toBeNull()
    expect(liveError('', [requiredError('required'), ...rules], true)).toBe('required')
  })
})

describe('numbers', () => {
  it('refuses letters and a second decimal point, and lets a half-typed number be', () => {
    const rules = [numberError('number')]
    expect(liveError('', rules, true)).toBeNull()
    expect(liveError('1', rules, false)).toBeNull()
    expect(liveError('1.', rules, false)).toBeNull()
    expect(liveError('12.50', rules, false)).toBeNull()
    expect(liveError('12a', rules, false)).toBe('number')
    expect(liveError('1.2.3', rules, false)).toBe('number')
  })

  it('keeps integers whole', () => {
    const rules = [integerError('integer')]
    expect(liveError('12', rules, false)).toBeNull()
    expect(liveError('12.', rules, false)).toBe('integer')
    expect(liveError('12.5', rules, false)).toBe('integer')
  })

  it('holds a percentage to 0 through 100', () => {
    const rules = [percentError('percent')]
    expect(firstError('0', rules)).toBeNull()
    expect(firstError('100', rules)).toBeNull()
    expect(firstError('15.5', rules)).toBeNull()
    expect(firstError('101', rules)).toBe('percent')
    expect(firstError('-1', rules)).toBe('percent')
  })

  it('holds a value between a floor and a ceiling', () => {
    expect(firstError('-1', [minValueError(0, 'min')])).toBe('min')
    expect(firstError('0', [minValueError(0, 'min')])).toBeNull()
    expect(firstError('100.01', [maxValueError(100, 'max')])).toBe('max')
    expect(firstError('', [maxValueError(100, 'max')])).toBeNull()
  })
})

describe('text shapes', () => {
  it('checks an email', () => {
    expect(firstError('mona@example.test', [emailError('email')])).toBeNull()
    expect(firstError('mona@', [emailError('email')])).toBe('email')
  })

  it('checks a link', () => {
    expect(firstError('https://nawyorders.com', [urlError('url')])).toBeNull()
    expect(firstError('nawyorders.com', [urlError('url')])).toBe('url')
  })

  it('checks a code against the shape the server accepts', () => {
    const rules = [patternError(/^[A-Za-z0-9_-]{3,32}$/, 'code')]
    expect(firstError('EID20', rules)).toBeNull()
    expect(firstError('EID-20_off', rules)).toBeNull()
    expect(firstError('EID 20', rules)).toBe('code')
    expect(firstError('E1', rules)).toBe('code')
  })

  it('holds a length', () => {
    expect(firstError('ab', [minLengthError(3, 'min')])).toBe('min')
    expect(firstError('abc', [minLengthError(3, 'min')])).toBeNull()
    expect(firstError('abcd', [maxLengthError(3, 'max')])).toBe('max')
  })
})

describe('ranges', () => {
  it('keeps an end after its start', () => {
    const rules = [afterError('09:00', 'after')]
    expect(firstError('10:00', rules)).toBeNull()
    expect(firstError('09:00', rules)).toBe('after')
    expect(firstError('08:00', rules)).toBe('after')
    expect(firstError('', rules)).toBeNull()
    expect(firstError('10:00', [afterError('', 'after')])).toBeNull()
  })

  it('keeps two ends of the same window apart', () => {
    const rules = [differentFromError('12:00', 'different')]
    expect(firstError('12:00', rules)).toBe('different')
    expect(firstError('13:00', rules)).toBeNull()
  })
})
