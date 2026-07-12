import { useRef, useState } from 'react'
import { ChevronRight, Download, Upload, Trash2 } from 'lucide-react'
import { useApp } from '../state/AppContext'
import { useTransactions } from '../state/hooks'
import type { Language, ModuleKey, Theme } from '../types'
import { clearAllData, exportBackupToFile, importBackupFromFile, backupReminderDue } from '../lib/backup'

const ALL_MODULES: ModuleKey[] = ['budget', 'accounts', 'goals', 'reports']

export function SettingsScreen({ onOpenCategories }: { onOpenCategories: () => void }) {
  const { t, settings, updateSettings, locale } = useApp()
  const txs = useTransactions()
  const [name, setName] = useState(settings.userName)
  const [rate, setRate] = useState(String(settings.exchangeRate))
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const saveRate = async () => {
    const v = parseFloat(rate)
    if (v > 0) await updateSettings({ exchangeRate: Math.round(v * 100) / 100 })
    else setRate(String(settings.exchangeRate))
  }

  const onImport = async (file: File | undefined) => {
    if (!file) return
    if (!window.confirm(t('backup.importConfirm'))) return
    try {
      await importBackupFromFile(file)
      setMsg(t('backup.importOk'))
    } catch {
      setMsg(t('backup.importErr'))
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const onClear = async () => {
    if (!window.confirm(t('backup.clearConfirm1'))) return
    if (!window.confirm(t('backup.clearConfirm2'))) return
    await clearAllData()
  }

  const toggleModule = (m: ModuleKey) => {
    const cur = settings.enabledTabs
    const next = cur.includes(m) ? cur.filter((x) => x !== m) : [...ALL_MODULES.filter((x) => cur.includes(x) || x === m)]
    void updateSettings({ enabledTabs: next })
  }

  const showReminder = backupReminderDue(settings.lastBackupAt, txs.length > 0)

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h1 style={{ fontSize: 24, fontWeight: 900 }}>{t('settings.title')}</h1>

      <section className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="section-label">{t('settings.profile')}</div>
        <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
          {t('settings.yourName')}
          <input
            className="input"
            style={{ marginTop: 6 }}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && updateSettings({ userName: name.trim() })}
          />
        </label>
        <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
          {t('settings.exchangeRate')}
          <input
            className="input"
            style={{ marginTop: 6 }}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            onBlur={saveRate}
          />
        </label>
      </section>

      <section className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="section-label">{t('settings.appearance')}</div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)', marginBottom: 6 }}>{t('settings.theme')}</div>
          <div className="seg">
            {(['light', 'dark', 'system'] as Theme[]).map((th) => (
              <button key={th} className={settings.theme === th ? 'active' : ''} onClick={() => updateSettings({ theme: th })}>
                {t(`settings.theme.${th}`)}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)', marginBottom: 6 }}>{t('settings.language')}</div>
          <div className="seg">
            {(['ru', 'en'] as Language[]).map((lg) => (
              <button key={lg} className={settings.language === lg ? 'active' : ''} onClick={() => updateSettings({ language: lg })}>
                {lg === 'ru' ? 'Русский' : 'English'}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-label">{t('settings.tabs')}</div>
        {ALL_MODULES.map((m) => (
          <label key={m} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, minHeight: 44 }}>
            {t(`tabs.${m}`)}
            <input
              type="checkbox"
              checked={settings.enabledTabs.includes(m)}
              onChange={() => toggleModule(m)}
              style={{ width: 22, height: 22, accentColor: 'var(--green)' }}
            />
          </label>
        ))}
        <button
          onClick={onOpenCategories}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: 'none', background: 'none', fontWeight: 800, fontSize: 16, color: 'var(--text)', minHeight: 44, cursor: 'pointer', padding: 0 }}
        >
          {t('settings.categories')}
          <ChevronRight size={20} color="var(--muted)" />
        </button>
      </section>

      <section className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="section-label">{t('backup.title')}</div>
        {showReminder && (
          <div className="banner" style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}>
            💾 {t('backup.reminder')}
          </div>
        )}
        <div style={{ color: 'var(--muted)', fontWeight: 700, fontSize: 13 }}>
          {settings.lastBackupAt
            ? t('backup.last', {
                date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(settings.lastBackupAt)),
              })
            : t('backup.never')}
        </div>
        <button className="btn btn-green" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} onClick={() => exportBackupToFile()}>
          <Download size={18} /> {t('backup.export')}
        </button>
        <button className="btn btn-ghost" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} onClick={() => fileRef.current?.click()}>
          <Upload size={18} /> {t('backup.import')}
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
        {msg && (
          <div className="banner" style={{ background: 'var(--green-soft)', color: 'var(--green-strong)' }}>
            {msg}
          </div>
        )}
        <button className="btn btn-danger-outline" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} onClick={onClear}>
          <Trash2 size={18} /> {t('backup.clear')}
        </button>
      </section>

      <div style={{ color: 'var(--muted)', fontWeight: 700, fontSize: 12.5, textAlign: 'center', padding: '0 12px' }}>
        🔒 {t('settings.privacy')}
      </div>
    </div>
  )
}
