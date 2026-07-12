import { useState } from 'react'
import { db, uid } from '../db/db'
import { useApp } from '../state/AppContext'
import type { AccountType, Currency, Language } from '../types'
import { ACCOUNT_TYPE_ICON } from '../components/TxRow'

const TYPES: AccountType[] = ['card', 'cash', 'bank', 'savings', 'investment']

export function Onboarding() {
  const { t, settings, updateSettings } = useApp()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(settings.userName)
  const [accName, setAccName] = useState('')
  const [type, setType] = useState<AccountType>('card')
  const [currency, setCurrency] = useState<Currency>('RUB')
  const [start, setStart] = useState('')

  const finish = async () => {
    const n = accName.trim() || t('onb.defaultAccount')
    await db.accounts.add({
      id: uid(),
      name: n,
      type,
      currency,
      startingBalance: parseFloat(start) || 0,
      color: '#C9F2D9',
    })
    await updateSettings({ userName: name.trim() || settings.userName, onboarded: true })
  }

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: '100dvh', gap: 16, paddingBottom: 24 }}>
      {step === 0 ? (
        <>
          <div style={{ fontSize: 64, textAlign: 'center' }}>👛</div>
          <h1 style={{ fontSize: 28, fontWeight: 900, textAlign: 'center' }}>{t('onb.welcome')}</h1>
          <p style={{ color: 'var(--muted)', fontWeight: 700, textAlign: 'center', lineHeight: 1.5 }}>{t('onb.text')}</p>
          <div className="seg" style={{ maxWidth: 220, margin: '0 auto' }}>
            {(['ru', 'en'] as Language[]).map((lg) => (
              <button key={lg} className={settings.language === lg ? 'active' : ''} onClick={() => updateSettings({ language: lg })}>
                {lg === 'ru' ? 'Русский' : 'English'}
              </button>
            ))}
          </div>
          <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
            {t('settings.yourName')}
            <input className="input" style={{ marginTop: 6 }} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <button className="btn btn-green" onClick={() => setStep(1)}>
            {t('onb.next')}
          </button>
        </>
      ) : (
        <>
          <h1 style={{ fontSize: 26, fontWeight: 900 }}>{t('onb.firstAccount')}</h1>
          <p style={{ color: 'var(--muted)', fontWeight: 700 }}>{t('onb.firstAccountText')}</p>
          <input className="input" placeholder={t('onb.defaultAccount')} value={accName} onChange={(e) => setAccName(e.target.value)} />
          <div style={{ display: 'flex', gap: 10 }}>
            <select className="input" value={type} onChange={(e) => setType(e.target.value as AccountType)}>
              {TYPES.map((ty) => (
                <option key={ty} value={ty}>
                  {ACCOUNT_TYPE_ICON[ty]} {t(`acc.type.${ty}`)}
                </option>
              ))}
            </select>
            <select className="input" style={{ width: 110 }} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              <option value="RUB">₽ RUB</option>
              <option value="USD">$ USD</option>
            </select>
          </div>
          <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
            {t('acc.startingBalance')}
            <input className="input" type="number" inputMode="decimal" step="0.01" style={{ marginTop: 6 }} value={start} onChange={(e) => setStart(e.target.value)} placeholder="0" />
          </label>
          <button className="btn btn-green" onClick={finish}>
            {t('onb.create')}
          </button>
        </>
      )}
    </div>
  )
}
