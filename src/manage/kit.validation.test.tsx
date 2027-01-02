import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ValidatedField, ValidatedTextArea } from './kit'
import { fieldRules } from './fieldRules'

const nameAr = fieldRules({ label: 'الاسم بالعربية', kind: 'arabicText', required: true, maxLength: 200 }, 'ar')

function Harness({ showErrors = false }: { showErrors?: boolean }) {
  const [value, setValue] = useState('')
  return <ValidatedField id="f" label="الاسم بالعربية" value={value} onChange={setValue} rules={nameAr} showErrors={showErrors} hint="حتى 200 حرف" />
}

describe('ValidatedField', () => {
  it('flags a Latin name while it is being typed, and clears it on the fix', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByLabelText('الاسم بالعربية')
    await user.type(input, 'Ah')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('الاسم بالعربية بالحروف العربية بس. شيل الحروف الإنجليزية.')).toBeInTheDocument()
    expect(input.getAttribute('aria-describedby')).toBe('f-error')
    await user.clear(input)
    await user.type(input, 'أحمد')
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByText('الاسم بالعربية بالحروف العربية بس. شيل الحروف الإنجليزية.')).toBeNull()
  })

  it('judges every keystroke strictly, with no wait for blur', async () => {
    const user = userEvent.setup()
    function Phone() {
      const [value, setValue] = useState('')
      return <ValidatedField id="ph" label="رقم الفرع" value={value} onChange={setValue} rules={fieldRules({ label: 'رقم الفرع', kind: 'phone', required: true }, 'ar')} />
    }
    render(<Phone />)
    const input = screen.getByLabelText('رقم الفرع')
    expect(input).not.toHaveAttribute('aria-invalid')
    await user.type(input, '0')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText(/رقم مصري من 11 رقم/)).toBeInTheDocument()
    await user.type(input, '1012345678')
    expect(input).not.toHaveAttribute('aria-invalid')
  })

  it('announces the message through a live region', async () => {
    const user = userEvent.setup()
    const { container } = render(<Harness />)
    await user.type(screen.getByLabelText('الاسم بالعربية'), 'A')
    const live = container.querySelector('[aria-live="polite"]')
    expect(live?.textContent).toContain('شيل الحروف الإنجليزية')
  })

  it('stays quiet on an untouched empty field and shows the required message after a refused save', () => {
    const { rerender } = render(<Harness />)
    expect(screen.queryByText('الاسم بالعربية مطلوب.')).toBeNull()
    rerender(<Harness showErrors />)
    expect(screen.getByText('الاسم بالعربية مطلوب.')).toBeInTheDocument()
    expect(screen.getByLabelText('الاسم بالعربية')).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps the hint while the field is valid and hides it behind the error', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.getByText('حتى 200 حرف')).toBeInTheDocument()
    await user.type(screen.getByLabelText('الاسم بالعربية'), 'A')
    expect(screen.queryByText('حتى 200 حرف')).toBeNull()
  })

  it('uses the same red border and message for a text area', async () => {
    const user = userEvent.setup()
    function Area() {
      const [value, setValue] = useState('')
      return <ValidatedTextArea id="t" label="الوصف" value={value} onChange={setValue} rules={fieldRules({ label: 'الوصف', kind: 'arabicText', maxLength: 10 }, 'ar')} rows={2} />
    }
    render(<Area />)
    const area = screen.getByLabelText('الوصف')
    await user.type(area, 'Hello')
    expect(area).toHaveAttribute('aria-invalid', 'true')
    expect(area.className).toContain('aria-[invalid=true]:!border-error-600')
  })

  it('does not flag a disabled field', () => {
    render(<ValidatedField id="d" label="الاسم" value="" onChange={() => {}} rules={nameAr} showErrors disabled />)
    expect(screen.getByLabelText('الاسم')).not.toHaveAttribute('aria-invalid')
  })
})
