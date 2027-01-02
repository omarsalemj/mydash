import { describe, expect, it } from 'vitest'
import { firstError } from '../validation'
import { fieldMessages, fieldRules, invalidFields } from './fieldRules'

describe('fieldRules', () => {
  it('builds the rules a field kind needs, in the language of the screen', () => {
    const ar = fieldRules({ label: 'الاسم بالعربية', kind: 'arabicText', required: true, maxLength: 200 }, 'ar')
    expect(firstError('', ar)).toBe('الاسم بالعربية مطلوب.')
    expect(firstError('Grills', ar)).toBe('الاسم بالعربية بالحروف العربية بس. شيل الحروف الإنجليزية.')
    expect(firstError('مشويات', ar)).toBeNull()

    const en = fieldRules({ label: 'English name', kind: 'latinText', required: true, maxLength: 200 }, 'en')
    expect(firstError('', en)).toBe('English name is required.')
    expect(firstError('مشويات', en)).toBe('English name must be in English letters. Remove the Arabic letters.')
    expect(firstError('Grills', en)).toBeNull()
  })

  it('mirrors a length the API enforces', () => {
    const rules = fieldRules({ label: 'Code', kind: 'latinText', required: true, maxLength: 40 }, 'en')
    expect(firstError('a'.repeat(40), rules)).toBeNull()
    expect(firstError('a'.repeat(41), rules)).toBe('At most 40 characters. Shorten it.')
  })

  it('holds a percentage to 0 through 100 and a price above zero', () => {
    const percent = fieldRules({ label: 'Discount', kind: 'percent', required: true }, 'en')
    expect(firstError('101', percent)).toBe('A percentage from 0 to 100. Example: 15')
    const price = fieldRules({ label: 'Price', kind: 'number', required: true, minValue: 0 }, 'ar')
    expect(firstError('-1', price)).toBe('أقل قيمة مسموحة 0.')
    expect(firstError('abc', price)).toBe('أرقام بس، من غير حروف. مثال: 25.50')
  })

  it('refuses a price that is not above zero, in both languages', () => {
    const ar = fieldRules({ label: 'سعر العرض', kind: 'number', required: true, greaterThan: 0 }, 'ar')
    expect(firstError('0', ar)).toBe('لازم تكون أكبر من 0.')
    expect(firstError('0.5', ar)).toBeNull()
    const en = fieldRules({ label: 'Offer price', kind: 'number', required: true, greaterThan: 0 }, 'en')
    expect(firstError('0', en)).toBe('It has to be more than 0.')
  })

  it('refuses a daily percentage that reaches 100, the way the API does', () => {
    const rules = fieldRules({ label: 'الخصم', kind: 'percent', required: true, greaterThan: 0, lessThan: 100 }, 'ar')
    expect(firstError('0', rules)).toBe('لازم تكون أكبر من 0.')
    expect(firstError('100', rules)).toBe('لازم تكون أقل من 100.')
    expect(firstError('99.5', rules)).toBeNull()
  })

  it('names the field in a required message', () => {
    const rules = fieldRules({ label: 'رقم الفرع', kind: 'phone', required: true }, 'ar')
    expect(firstError('', rules)).toBe('رقم الفرع مطلوب.')
  })

  it('carries the code hint as its message', () => {
    const rules = fieldRules({ label: 'Code', kind: 'code', required: true, pattern: /^[A-Z0-9]{3,32}$/, codeHint: 'Uppercase letters and digits, 3 to 32.' }, 'en')
    expect(firstError('ab', rules)).toBe('Uppercase letters and digits, 3 to 32.')
  })

  it('knows both languages for every message', () => {
    for (const lang of ['ar', 'en'] as const) {
      expect(fieldMessages[lang].phone.length).toBeGreaterThan(10)
      expect(fieldMessages[lang].required('X')).toContain('X')
    }
  })
})

describe('invalidFields', () => {
  const nameAr = fieldRules({ label: 'Name', kind: 'arabicText', required: true }, 'en')
  const price = fieldRules({ label: 'Price', kind: 'number', required: true, minValue: 0 }, 'en')

  it('is the save refusal: true when any field is wrong, false when all are good', () => {
    expect(invalidFields(['أحمد', nameAr], ['12', price])).toBe(false)
    expect(invalidFields(['Ahmed', nameAr], ['12', price])).toBe(true)
    expect(invalidFields(['أحمد', nameAr], ['', price])).toBe(true)
  })
})
