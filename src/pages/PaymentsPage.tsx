import { useCallback, useEffect, useState } from 'react'
import type { Api } from '../api'
import type { PaymentMethodName, RestaurantPaymentMethodConfig } from '../api/types'
import { can, PERMISSIONS } from '../authz'
import { canOpenPage } from '../pageAccess'
import type { Lang, T } from '../i18n'
import { PageHeading } from '../components/PageHeading'
import { BanknoteIcon, CreditCardIcon, SpinnerIcon, WalletIcon } from '../icons'
import { BTN_PRIMARY, EmptyPanel, ErrorPanel, INPUT, LoadingPanel, Switch, ValidatedField, ValidatedTextArea } from '../manage/kit'
import { fieldRules, invalidFields } from '../manage/fieldRules'
import { manageCopy } from '../manage/text'
import { describeLoadError } from '../loadError'

export type PaymentsPageProps = {
  t: T
  lang: Lang
  api: Api
  permissions: readonly string[]
  onToast: (message: string, kind?: 'success' | 'error') => void
}

const ICONS: Record<PaymentMethodName, typeof BanknoteIcon> = { Cash: BanknoteIcon, InstaPay: CreditCardIcon, MobileWallet: WalletIcon }

export default function PaymentsPage({ lang, api, permissions, onToast }: PaymentsPageProps) {
  const c = manageCopy[lang]
  const p = c.payments
  const canManage = can(permissions, PERMISSIONS.restaurantSettingsManage)
  // Same access row the sidebar uses, so the entry and the page cannot disagree
  const canView = canOpenPage('payments', permissions)
  const [methods, setMethods] = useState<RestaurantPaymentMethodConfig[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadFailure, setLoadFailure] = useState<unknown>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!canView) return
    let cancelled = false
    setState('loading')
    api.listPaymentMethods()
      .then((list) => {
        if (cancelled) return
        setMethods(list)
        setState('ready')
      })
      .catch((caught: unknown) => {
        if (!cancelled) { setLoadFailure(caught); setState('error') }
      })
    return () => {
      cancelled = true
    }
  }, [api, canView, reloadKey])

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])
  if (!canView) return <EmptyPanel text={c.noAccess} />

  return (
    <div>
      <PageHeading title={p.title} subtitle={p.subtitle} />
      {state === 'loading' && <LoadingPanel text={c.loading} />}
      {state === 'error' && <ErrorPanel text={describeLoadError(loadFailure, lang)} retry={c.retry} onRetry={reload} />}
      {state === 'ready' && (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {methods.map((method) => (
            <MethodCard
              key={method.paymentMethod}
              lang={lang}
              method={method}
              canManage={canManage}
              onSave={async (input) => {
                const saved = await api.updatePaymentMethod(method.paymentMethod, input)
                setMethods((list) => list.map((item) => (item.paymentMethod === saved.paymentMethod ? saved : item)))
                onToast(c.saved)
              }}
              onError={() => onToast(c.saveError, 'error')}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function MethodCard({ lang, method, canManage, onSave, onError }: {
  lang: Lang
  method: RestaurantPaymentMethodConfig
  canManage: boolean
  onSave: (input: Partial<RestaurantPaymentMethodConfig>) => Promise<void>
  onError: () => void
}) {
  const p = manageCopy[lang].payments
  const isCash = method.paymentMethod === 'Cash'
  const Icon = ICONS[method.paymentMethod]
  const id = method.paymentMethod
  const [draft, setDraft] = useState({
    nameAr: method.nameAr,
    nameEn: method.nameEn,
    accountIdentifier: method.accountIdentifier ?? '',
    instructionsAr: method.instructionsAr ?? '',
    instructionsEn: method.instructionsEn ?? '',
    isEnabled: method.isEnabled,
  })
  const [saving, setSaving] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const patch = (next: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...next }))
  // The method name is the only text a customer reads on the checkout, so both
  // languages are required and each stays in its own script. The instructions
  // mirror the API's 500-character cap.
  const nameArRules = fieldRules({ label: p.nameAr, kind: 'arabicText', required: true, maxLength: 200 }, lang)
  const nameEnRules = fieldRules({ label: p.nameEn, kind: 'latinText', required: true, maxLength: 200 }, lang)
  const accountRules = fieldRules({ label: p.account, kind: 'text', maxLength: 100 }, lang)
  const instructionsArRules = fieldRules({ label: p.instructionsAr, kind: 'arabicText', maxLength: 500 }, lang)
  const instructionsEnRules = fieldRules({ label: p.instructionsEn, kind: 'latinText', maxLength: 500 }, lang)

  const submit = async () => {
    if (invalidFields(
      [draft.nameAr, nameArRules],
      [draft.nameEn, nameEnRules],
      [draft.accountIdentifier, accountRules],
      [draft.instructionsAr, instructionsArRules],
      [draft.instructionsEn, instructionsEnRules],
    )) {
      setShowErrors(true)
      setInvalid(true)
      return
    }
    setInvalid(false)
    setSaving(true)
    try {
      await onSave({
        nameAr: draft.nameAr.trim(),
        nameEn: draft.nameEn.trim(),
        accountIdentifier: isCash ? null : draft.accountIdentifier.trim() || null,
        instructionsAr: draft.instructionsAr.trim() || null,
        instructionsEn: draft.instructionsEn.trim() || null,
        isEnabled: isCash ? true : draft.isEnabled,
        requiresVerificationProof: !isCash,
      })
    } catch {
      onError()
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="dashboard-panel h-fit p-4 sm:p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <h2 className="text-base font-extrabold text-stone-800">{p.methods[method.paymentMethod]}</h2>
          <p className="mt-0.5 text-xs text-stone-500">{isCash ? p.cashLocked : p.proofLocked}</p>
        </div>
      </div>
      <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); void submit() }}>
        {invalid && <p role="alert" className="rounded-xl bg-error-50 px-3 py-2 text-xs font-bold text-error-700">{p.invalid}</p>}
        <Switch checked={isCash ? true : draft.isEnabled} label={`${p.methods[method.paymentMethod]}: ${p.enabled}`} disabled={isCash || !canManage} onChange={() => patch({ isEnabled: !draft.isEnabled })} />
        <ValidatedField id={`${id}-name-ar`} label={p.nameAr} value={draft.nameAr} onChange={(value) => patch({ nameAr: value })} rules={nameArRules} showErrors={showErrors} disabled={!canManage} inputClassName={INPUT} maxLength={200} />
        <ValidatedField id={`${id}-name-en`} label={p.nameEn} value={draft.nameEn} onChange={(value) => patch({ nameEn: value })} rules={nameEnRules} showErrors={showErrors} disabled={!canManage} inputClassName={`${INPUT} text-start`} dir="ltr" maxLength={200} />
        {!isCash && (
          <ValidatedField id={`${id}-account`} label={p.account} value={draft.accountIdentifier} onChange={(value) => patch({ accountIdentifier: value })} rules={accountRules} showErrors={showErrors} disabled={!canManage} inputClassName={`${INPUT} text-start`} dir="ltr" maxLength={100} />
        )}
        <ValidatedTextArea id={`${id}-ins-ar`} label={p.instructionsAr} value={draft.instructionsAr} onChange={(value) => patch({ instructionsAr: value })} rules={instructionsArRules} showErrors={showErrors} disabled={!canManage} inputClassName={INPUT} rows={2} maxLength={500} />
        <ValidatedTextArea id={`${id}-ins-en`} label={p.instructionsEn} value={draft.instructionsEn} onChange={(value) => patch({ instructionsEn: value })} rules={instructionsEnRules} showErrors={showErrors} disabled={!canManage} inputClassName={`${INPUT} text-start`} rows={2} dir="ltr" maxLength={500} />
        {canManage && (
          <button type="submit" disabled={saving} className={BTN_PRIMARY}>
            {saving && <SpinnerIcon className="h-4 w-4" />}
            {p.save}
          </button>
        )}
      </form>
    </section>
  )
}
