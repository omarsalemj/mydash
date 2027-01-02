import { useCallback, useEffect, useState } from 'react'
import type { Api } from '../api'
import { ApiError } from '../api/types'
import type { Coupon, CouponDiscountType, CouponStatus, CreateCouponInput, UpdateCouponInput } from '../api/coupons'
import { COUPON_DISCOUNT_TYPES, COUPON_STATUSES, isValidCouponCode } from '../api/coupons'
import { can, PERMISSIONS } from '../authz'
import type { Lang, T } from '../i18n'
import { formatOrderTotal } from '../orders'
import { Modal } from '../components/Modal'
import { PageHeading } from '../components/PageHeading'
import { EditIcon, PlusIcon, SpinnerIcon } from '../icons'
import { BTN_EDIT, BTN_GHOST, BTN_PRIMARY, btnDanger, EmptyPanel, ErrorPanel, Field, fromLocalInput, INPUT, LoadingPanel, Pill, Switch, toLocalInput, ValidatedField } from '../manage/kit'
import { fieldRules, invalidFields } from '../manage/fieldRules'
import { manageCopy } from '../manage/text'
import { describeLoadError } from '../loadError'

export type CouponsPageProps = {
  t: T
  lang: Lang
  api: Api
  permissions: readonly string[]
  onToast: (message: string, kind?: 'success' | 'error') => void
}

const TONES: Record<CouponStatus, 'good' | 'gold' | 'muted' | 'bad'> = {
  Active: 'good',
  Scheduled: 'gold',
  Disabled: 'muted',
  Expired: 'bad',
  Exhausted: 'bad',
}

type Draft = {
  code: string
  titleAr: string
  titleEn: string
  discountType: CouponDiscountType
  discountValue: string
  maxDiscountAmount: string
  minOrderSubTotal: string
  maxTotalUses: string
  maxUsesPerCustomer: string
  firstOrderOnly: boolean
  startsAt: string
  endsAt: string
  isActive: boolean
  notifyCustomers: boolean
}

function emptyDraft(): Draft {
  const start = new Date()
  const end = new Date(start.getTime() + 30 * 86_400_000)
  return {
    code: '',
    titleAr: '',
    titleEn: '',
    discountType: 'Percentage',
    discountValue: '',
    maxDiscountAmount: '',
    minOrderSubTotal: '',
    maxTotalUses: '',
    maxUsesPerCustomer: '',
    firstOrderOnly: false,
    startsAt: toLocalInput(start.toISOString()),
    endsAt: toLocalInput(end.toISOString()),
    isActive: true,
    notifyCustomers: false,
  }
}

function draftFromCoupon(coupon: Coupon): Draft {
  const text = (value: number | null) => (value == null ? '' : String(value))
  return {
    code: coupon.code,
    titleAr: coupon.titleAr,
    titleEn: coupon.titleEn,
    discountType: coupon.discountType,
    discountValue: coupon.discountType === 'FreeDelivery' ? '' : String(coupon.discountValue),
    maxDiscountAmount: text(coupon.maxDiscountAmount),
    minOrderSubTotal: text(coupon.minOrderSubTotal),
    maxTotalUses: text(coupon.maxTotalUses),
    maxUsesPerCustomer: text(coupon.maxUsesPerCustomer),
    firstOrderOnly: coupon.firstOrderOnly,
    startsAt: toLocalInput(coupon.startsAtUtc),
    endsAt: toLocalInput(coupon.endsAtUtc),
    isActive: coupon.isActive,
    notifyCustomers: false,
  }
}

// A blank box means "no limit"; anything else must be a number.
function optionalNumber(value: string): number | null | 'bad' {
  const trimmed = value.trim()
  if (!trimmed) return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : 'bad'
}

export default function CouponsPage({ t, lang, api, permissions, onToast }: CouponsPageProps) {
  const c = manageCopy[lang]
  const o = c.coupons
  const canManage = can(permissions, PERMISSIONS.offersManage)
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadFailure, setLoadFailure] = useState<unknown>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [status, setStatus] = useState<CouponStatus | ''>('')
  const [editing, setEditing] = useState<{ coupon: Coupon | null } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    if (!canManage) return
    let cancelled = false
    setState('loading')
    api
      .listCoupons({ status: status || undefined, pageSize: 100 })
      .then((page) => {
        if (cancelled) return
        setCoupons(page.items)
        setState('ready')
      })
      .catch((caught: unknown) => {
        if (!cancelled) { setLoadFailure(caught); setState('error') }
      })
    return () => {
      cancelled = true
    }
  }, [api, canManage, status, reloadKey])

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])
  const name = (coupon: Coupon) => (lang === 'ar' ? coupon.titleAr || coupon.titleEn : coupon.titleEn || coupon.titleAr)

  const summary = (coupon: Coupon) => {
    if (coupon.discountType === 'FreeDelivery') return o.freeDelivery
    const base =
      coupon.discountType === 'Percentage'
        ? `${coupon.discountValue}% ${o.off}`
        : `${formatOrderTotal(coupon.discountValue, lang)} ${o.off}`
    const cap = coupon.maxDiscountAmount != null ? ` ${o.upTo} ${formatOrderTotal(coupon.maxDiscountAmount, lang)}` : ''
    const min = coupon.minOrderSubTotal != null ? `، ${o.minimum} ${formatOrderTotal(coupon.minOrderSubTotal, lang)}` : ''
    return `${base}${cap}${min}`
  }

  const toggle = async (coupon: Coupon) => {
    if (busyId) return
    setBusyId(coupon.id)
    try {
      await api.updateCoupon(coupon.id, { isActive: !coupon.isActive })
      onToast(o.toggled)
      reload()
    } catch {
      onToast(c.saveError, 'error')
    } finally {
      setBusyId(null)
    }
  }

  if (!canManage) return <EmptyPanel text={c.noAccess} />

  return (
    <div>
      <PageHeading
        title={o.title}
        subtitle={o.subtitle}
        action={
          <button type="button" onClick={() => setEditing({ coupon: null })} className={BTN_PRIMARY}>
            <PlusIcon className="h-4 w-4" />
            {o.add}
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-44">
          <Field id="coupons-status" label={o.status}>
            <select id="coupons-status" value={status} onChange={(event) => setStatus(event.target.value as CouponStatus | '')} className={INPUT}>
              <option value="">{o.all}</option>
              {COUPON_STATUSES.map((value) => <option key={value} value={value}>{o.statuses[value]}</option>)}
            </select>
          </Field>
        </div>
      </div>

      {state === 'loading' && <LoadingPanel text={c.loading} />}
      {state === 'error' && <ErrorPanel text={describeLoadError(loadFailure, lang)} retry={c.retry} onRetry={reload} />}
      {state === 'ready' && coupons.length === 0 && <EmptyPanel text={o.empty} />}
      {state === 'ready' && coupons.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {coupons.map((coupon) => (
            <li key={coupon.id} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-4 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <p dir="ltr" className="break-all text-lg font-extrabold tracking-wide text-stone-800">{coupon.code}</p>
                <Pill tone={TONES[coupon.status]}>{o.statuses[coupon.status]}</Pill>
              </div>
              <p className="mt-1 break-words text-xs font-bold text-stone-500">{name(coupon)}</p>
              <p className="mt-2 text-sm font-extrabold text-brand-600">{summary(coupon)}</p>
              <p className="mt-2 text-xs text-stone-500 tabular-nums">
                {o.uses}: {coupon.currentUses}/{coupon.maxTotalUses ?? o.unlimited} • {o.granted}: {formatOrderTotal(coupon.totalDiscountGrantedEgp, lang)}
              </p>
              <p className="mt-1 text-xs text-stone-400 tabular-nums">
                {new Date(coupon.startsAtUtc).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB')} – {new Date(coupon.endsAtUtc).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB')}
              </p>
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                <Switch checked={coupon.isActive} label={`${o.active}: ${coupon.code}`} disabled={busyId === coupon.id} onChange={() => void toggle(coupon)} />
                <button type="button" onClick={() => setEditing({ coupon })} className={`${BTN_EDIT} min-h-10 px-3 text-xs`}>
                  <EditIcon className="h-4 w-4" />
                  {c.edit}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <CouponForm
          key={editing.coupon?.id ?? 'new'}
          t={t}
          lang={lang}
          api={api}
          coupon={editing.coupon}
          onClose={() => setEditing(null)}
          onDone={(message) => {
            setEditing(null)
            onToast(message)
            reload()
          }}
        />
      )}
    </div>
  )
}

function CouponForm({ t, lang, api, coupon, onClose, onDone }: {
  t: T
  lang: Lang
  api: Api
  coupon: Coupon | null
  onClose: () => void
  onDone: (message: string) => void
}) {
  const c = manageCopy[lang]
  const o = c.coupons
  const [draft, setDraft] = useState<Draft>(() => (coupon ? draftFromCoupon(coupon) : emptyDraft()))
  const [error, setError] = useState<string | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const patch = (next: Partial<Draft>) => setDraft((current) => ({ ...current, ...next }))
  const free = draft.discountType === 'FreeDelivery'

  // The API's rules for a coupon: a code of 3 to 32 Latin letters, digits, dashes
  // or underscores, both titles required, a discount above zero (a percentage at
  // most 100), the caps above zero when they are set, and a window that ends
  // after it starts.
  const codeRules = fieldRules({ label: o.code, kind: 'code', required: true, pattern: /^[A-Za-z0-9_-]{3,32}$/, codeHint: o.codeHint }, lang)
  const titleArRules = fieldRules({ label: c.offers.titleAr, kind: 'arabicText', required: true, maxLength: 200 }, lang)
  const titleEnRules = fieldRules({ label: c.offers.titleEn, kind: 'latinText', required: true, maxLength: 200 }, lang)
  const percentValueRules = fieldRules({ label: o.valuePercent, kind: 'percent', required: true, greaterThan: 0 }, lang)
  const amountValueRules = fieldRules({ label: o.valueAmount, kind: 'number', required: true, greaterThan: 0 }, lang)
  const valueRules = draft.discountType === 'Percentage' ? percentValueRules : amountValueRules
  const maxRules = fieldRules({ label: o.maxDiscount, kind: 'number', greaterThan: 0 }, lang)
  const minRules = fieldRules({ label: o.minOrder, kind: 'number', minValue: 0 }, lang)
  const usesRules = fieldRules({ label: o.maxUses, kind: 'integer', minValue: 1 }, lang)
  const perCustomerRules = fieldRules({ label: o.maxUsesPerCustomer, kind: 'integer', minValue: 1 }, lang)
  const startsRules = fieldRules({ label: o.starts, required: true }, lang)
  const endsRules = fieldRules({ label: o.ends, required: true, after: draft.startsAt }, lang)

  const submit = async () => {
    setError(null)
    const code = draft.code.trim()
    if (!isValidCouponCode(code)) {
      setShowErrors(true)
      setError(o.invalidCode)
      return
    }
    const startsAtUtc = fromLocalInput(draft.startsAt)
    const endsAtUtc = fromLocalInput(draft.endsAt)
    const value = free ? 0 : Number(draft.discountValue)
    const max = optionalNumber(draft.maxDiscountAmount)
    const min = optionalNumber(draft.minOrderSubTotal)
    const totalUses = optionalNumber(draft.maxTotalUses)
    const perCustomer = optionalNumber(draft.maxUsesPerCustomer)
    if (
      invalidFields(
        [draft.code, codeRules],
        [draft.titleAr, titleArRules],
        [draft.titleEn, titleEnRules],
        [draft.discountValue, valueRules],
        [draft.maxDiscountAmount, maxRules],
        [draft.minOrderSubTotal, minRules],
        [draft.maxTotalUses, usesRules],
        [draft.maxUsesPerCustomer, perCustomerRules],
        [draft.startsAt, startsRules],
        [draft.endsAt, endsRules],
      ) ||
      !startsAtUtc || !endsAtUtc ||
      Date.parse(endsAtUtc) <= Date.parse(startsAtUtc) ||
      max === 'bad' || min === 'bad' || totalUses === 'bad' || perCustomer === 'bad'
    ) {
      setShowErrors(true)
      setError(o.invalid)
      return
    }
    setSaving(true)
    try {
      if (coupon) {
        const input: UpdateCouponInput = {
          code,
          titleAr: draft.titleAr.trim(),
          titleEn: draft.titleEn.trim(),
          discountType: draft.discountType,
          discountValue: value,
          startsAtUtc,
          endsAtUtc,
          firstOrderOnly: draft.firstOrderOnly,
          isActive: draft.isActive,
          ...(max === null ? { clearMaxDiscountAmount: true } : { maxDiscountAmount: max }),
          ...(min === null ? { clearMinOrderSubTotal: true } : { minOrderSubTotal: min }),
          ...(totalUses === null ? { clearMaxTotalUses: true } : { maxTotalUses: totalUses }),
          ...(perCustomer === null ? { clearMaxUsesPerCustomer: true } : { maxUsesPerCustomer: perCustomer }),
        }
        await api.updateCoupon(coupon.id, input)
      } else {
        const input: CreateCouponInput = {
          code,
          titleAr: draft.titleAr.trim(),
          titleEn: draft.titleEn.trim(),
          discountType: draft.discountType,
          discountValue: value,
          maxDiscountAmount: max,
          minOrderSubTotal: min,
          startsAtUtc,
          endsAtUtc,
          maxTotalUses: totalUses,
          maxUsesPerCustomer: perCustomer,
          firstOrderOnly: draft.firstOrderOnly,
          isActive: draft.isActive,
          notifyCustomers: draft.notifyCustomers,
        }
        await api.createCoupon(input)
      }
      onDone(c.saved)
    } catch (cause) {
      setError(saveMessage(cause, o, c.saveError))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!coupon) return
    setSaving(true)
    try {
      await api.deleteCoupon(coupon.id)
      onDone(c.deleted)
    } catch {
      setError(c.saveError)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={coupon ? o.edit : o.add}
      closeLabel={t.actions.close}
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {coupon && (
              <button type="button" disabled={saving} onClick={() => (confirming ? void remove() : setConfirming(true))} className={btnDanger(confirming)}>
                {confirming ? c.confirmDelete : c.delete}
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={BTN_GHOST}>{c.cancel}</button>
            <button type="button" disabled={saving} onClick={() => void submit()} className={BTN_PRIMARY}>
              {saving && <SpinnerIcon className="h-4 w-4" />}
              {c.save}
            </button>
          </div>
        </div>
      }
    >
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); void submit() }}>
        {error && <p role="alert" className="rounded-xl bg-error-50 px-3 py-2 text-sm font-bold text-error-700 sm:col-span-2">{error}</p>}
        <ValidatedField id="coupon-code" label={o.code} hint={o.codeHint} value={draft.code} onChange={(value) => patch({ code: value.toUpperCase() })} rules={codeRules} showErrors={showErrors} inputClassName={`${INPUT} text-start`} dir="ltr" maxLength={32} autoCapitalize="characters" />
        <Field id="coupon-type" label={o.type}>
          <select id="coupon-type" value={draft.discountType} onChange={(event) => patch({ discountType: event.target.value as CouponDiscountType })} className={INPUT}>
            {COUPON_DISCOUNT_TYPES.map((value) => <option key={value} value={value}>{o.types[value]}</option>)}
          </select>
        </Field>
        <ValidatedField id="coupon-title-ar" label={c.offers.titleAr} value={draft.titleAr} onChange={(value) => patch({ titleAr: value })} rules={titleArRules} showErrors={showErrors} inputClassName={INPUT} maxLength={200} />
        <ValidatedField id="coupon-title-en" label={c.offers.titleEn} value={draft.titleEn} onChange={(value) => patch({ titleEn: value })} rules={titleEnRules} showErrors={showErrors} inputClassName={`${INPUT} text-start`} dir="ltr" maxLength={200} />
        {!free && (
          <ValidatedField id="coupon-value" label={draft.discountType === 'Percentage' ? o.valuePercent : o.valueAmount} value={draft.discountValue} onChange={(value) => patch({ discountValue: value })} rules={valueRules} showErrors={showErrors} inputClassName={INPUT} type="number" min="0" step="0.01" inputMode="decimal" />
        )}
        <ValidatedField id="coupon-max" label={o.maxDiscount} placeholder={o.unlimited} value={draft.maxDiscountAmount} onChange={(value) => patch({ maxDiscountAmount: value })} rules={maxRules} showErrors={showErrors} inputClassName={INPUT} type="number" min="0" step="0.01" inputMode="decimal" />
        <ValidatedField id="coupon-min" label={o.minOrder} placeholder={o.unlimited} value={draft.minOrderSubTotal} onChange={(value) => patch({ minOrderSubTotal: value })} rules={minRules} showErrors={showErrors} inputClassName={INPUT} type="number" min="0" step="0.01" inputMode="decimal" />
        <ValidatedField id="coupon-uses" label={o.maxUses} placeholder={o.unlimited} value={draft.maxTotalUses} onChange={(value) => patch({ maxTotalUses: value })} rules={usesRules} showErrors={showErrors} inputClassName={INPUT} type="number" min="1" step="1" inputMode="numeric" />
        <ValidatedField id="coupon-uses-customer" label={o.maxUsesPerCustomer} placeholder={o.unlimited} value={draft.maxUsesPerCustomer} onChange={(value) => patch({ maxUsesPerCustomer: value })} rules={perCustomerRules} showErrors={showErrors} inputClassName={INPUT} type="number" min="1" step="1" inputMode="numeric" />
        <ValidatedField id="coupon-starts" label={o.starts} value={draft.startsAt} onChange={(value) => patch({ startsAt: value })} rules={startsRules} showErrors={showErrors} inputClassName={INPUT} type="datetime-local" />
        <ValidatedField id="coupon-ends" label={o.ends} value={draft.endsAt} onChange={(value) => patch({ endsAt: value })} rules={endsRules} showErrors={showErrors} inputClassName={INPUT} type="datetime-local" />
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
          <span className="text-sm font-bold text-stone-800">{o.firstOrderOnly}</span>
          <Switch checked={draft.firstOrderOnly} label={o.firstOrderOnly} onChange={() => patch({ firstOrderOnly: !draft.firstOrderOnly })} />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
          <span className="text-sm font-bold text-stone-800">{o.active}</span>
          <Switch checked={draft.isActive} label={o.active} onChange={() => patch({ isActive: !draft.isActive })} />
        </div>
        {!coupon && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
            <span className="text-sm font-bold text-stone-800">{o.notify}</span>
            <Switch checked={draft.notifyCustomers} label={o.notify} onChange={() => patch({ notifyCustomers: !draft.notifyCustomers })} />
          </div>
        )}
      </form>
    </Modal>
  )
}

// Maps the API's answer to the message that names the problem
function saveMessage(cause: unknown, o: { invalid: string; invalidCode: string; codeTaken: string }, fallback: string): string {
  if (cause instanceof ApiError) {
    if (cause.code === 'conflict') return o.codeTaken
    const fields = Object.keys(cause.fieldErrors)
    if (fields.some((key) => /code/i.test(key))) return o.invalidCode
    if (cause.code === 'validation' || fields.length > 0) return o.invalid
  }
  return fallback
}
