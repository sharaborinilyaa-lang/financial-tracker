import { useState } from 'react'
import { db, uid } from '../db/db'
import { useApp } from '../state/AppContext'
import type { AccountType, Currency, Language } from '../types'

interface Preset {
  key: string
  type: AccountType
  currency: Currency
  icon: string
  color: string
  checked: boolean
}

const PRESETS: Preset[] = [
  { key: 'card', type: 'card', currency: 'RUB', icon: '💳', color: '#C9F2D9', checked: true },
  { key: 'cash', type: 'cash', currency: 'RUB', icon: '💵', color: '#FFE3B3', checked: true },
  { key: 'savings', type: 'savings', currency: 'RUB', icon: '🐖', color: '#E3D9FF', checked: false },
  { key: 'usd', type: 'bank', currency: 'USD', icon: '💲', color: '#BFE4FF', checked: false },
]

export function Onboarding() {
  const { t, settings, updateSettings } = useApp()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(settings.userName)
  const [checked, setChecked] = useState<Record<string, boolean>>(
    Object.fromEntries(PRESETS.map((p) => [p.key, p.checked])),
  )
  const [balances, setBalances] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  const finish = async () => {
    const picked = PRESETS.filter((p) => checked[p.key])
    if (picked.length === 0) {
      setError(t('onb.needOne'))
      return
    }
    await db.accounts.bulkAdd(
      picked.map((p) => ({
        id: uid(),
        name: t(`onb.acc.${p.key}`),
        type: p.type,
        currency: p.currency,
        startingBalance: parseFloat(balances[p.key] ?? '') || 0,
        icon: p.icon,
        color: p.color,
      })),
    )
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

          <div className="card" style={{ padding: '6px 14px' }}>
            {PRESETS.map((p) => (
              <div key={p.key} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 56 }}>
                <input
                  type="checkbox"
                  id={`preset-${p.key}`}
                  checked={checked[p.key]}
                  onChange={(e) => {
                    setChecked({ ...checked, [p.key]: e.target.checked })
                    setError('')
                  }}
                  style={{ width: 22, height: 22, accentColor: 'var(--green)', flex: 'none' }}
                />
                <label htmlFor={`preset-${p.key}`} style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, cursor: 'pointer' }}>
                  <span className="tx-ico" style={{ background: p.color, width: 36, height: 36, fontSize: 17 }}>{p.icon}</span>
                  <span style={{ fontWeight: 800, fontSize: 15 }}>
                    {t(`onb.acc.${p.key}`)}
                    <span style={{ color: 'var(--muted)', fontWeight: 700 }}> · {p.currency === 'USD' ? '$' : '₽'}</span>
                  </span>
                </label>
                {checked[p.key] && (
                  <input
                    className="input"
                    type="number"
                    inputMode="decimal"
                    placeholder="0"
                    aria-label={t('acc.startingBalance')}
                    style={{ width: 104, minHeight: 40, textAlign: 'right' }}
                    value={balances[p.key] ?? ''}
                    onChange={(e) => setBalances({ ...balances, [p.key]: e.target.value })}
                  />
                )}
              </div>
            ))}
          </div>

          {error && (
            <div className="banner" style={{ background: 'var(--pink-soft)', color: 'var(--pink)' }}>{error}</div>
          )}

          <button className="btn btn-green" onClick={finish}>
            {t('onb.create')}
          </button>
        </>
      )}
    </div>
  )
}
