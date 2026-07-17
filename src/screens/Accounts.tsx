import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, Plus } from 'lucide-react'
import { db, uid } from '../db/db'
import { useApp } from '../state/AppContext'
import { useAccounts, useTransactions } from '../state/hooks'
import type { Account, AccountType, Currency } from '../types'
import { Sheet } from '../components/Sheet'
import { ACCOUNT_TYPE_ICON } from '../components/TxRow'
import { accountBalance, totalCapitalRUB } from '../lib/calc'
import { fmtMoney } from '../lib/money'

const TYPES: AccountType[] = ['cash', 'card', 'bank', 'savings', 'investment']
const COLORS = ['#FFE3B3', '#BFE4FF', '#E3D9FF', '#FFD9E0', '#C9F2D9', '#FFF3B3', '#C9E9EE', '#E4E2DC']

export function Accounts({ onTransfer, openNewSignal }: { onTransfer: () => void; openNewSignal?: number }) {
  const { t, settings } = useApp()
  const accounts = useAccounts()
  const txs = useTransactions()
  const [editing, setEditing] = useState<Account | 'new' | null>(null)

  useEffect(() => {
    if (openNewSignal) setEditing('new')
  }, [openNewSignal])

  const capital = useMemo(() => totalCapitalRUB(accounts, txs, settings.exchangeRate), [accounts, txs, settings.exchangeRate])
  const active = accounts.filter((a) => !a.archived)
  const archived = accounts.filter((a) => a.archived)

  const row = (a: Account) => (
    <button key={a.id} className="tx-row" onClick={() => setEditing(a)}>
      <div className="tx-ico" style={{ background: a.color ?? 'var(--chip)' }}>
        {a.icon ?? ACCOUNT_TYPE_ICON[a.type]}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>{a.name}</div>
        <div style={{ color: 'var(--muted)', fontSize: 12.5, fontWeight: 700 }}>{t(`acc.type.${a.type}`)}</div>
      </div>
      <span style={{ fontWeight: 900 }}>{fmtMoney(accountBalance(a, txs), a.currency, settings.language)}</span>
    </button>
  )

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h1 style={{ fontSize: 24, fontWeight: 900 }}>{t('acc.title')}</h1>

      <section className="card" style={{ padding: 18 }}>
        <div className="section-label">{t('acc.total')}</div>
        <div style={{ fontWeight: 900, fontSize: 30, color: 'var(--green-strong)' }}>
          {fmtMoney(capital, 'RUB', settings.language)}
        </div>
      </section>

      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-ghost" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} onClick={() => setEditing('new')}>
          <Plus size={18} /> {t('acc.add')}
        </button>
        {active.length >= 2 && (
          <button className="btn btn-ghost" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }} onClick={onTransfer}>
            <ArrowLeftRight size={18} /> {t('acc.transfer')}
          </button>
        )}
      </div>

      {active.length === 0 ? (
        <div className="card" style={{ padding: 24, color: 'var(--muted)', fontWeight: 700, textAlign: 'center' }}>
          {t('acc.empty')}
        </div>
      ) : (
        <div className="card" style={{ padding: '4px 10px' }}>{active.map(row)}</div>
      )}

      {archived.length > 0 && (
        <section>
          <div className="section-label" style={{ marginBottom: 6 }}>{t('acc.archived')}</div>
          <div className="card" style={{ padding: '4px 10px', opacity: 0.65 }}>{archived.map(row)}</div>
        </section>
      )}

      <AccountSheet editing={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

export function AccountSheet({
  editing,
  onClose,
}: {
  editing: Account | 'new' | null
  onClose: () => void
}) {
  const { t } = useApp()
  const txs = useTransactions()
  const isNew = editing === 'new'
  const acc = isNew || !editing ? null : editing

  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('card')
  const [currency, setCurrency] = useState<Currency>('RUB')
  const [start, setStart] = useState('0')
  const [icon, setIcon] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [inited, setInited] = useState<string | null>(null)

  const key = editing === null ? null : isNew ? 'new' : acc!.id
  if (key !== inited) {
    setInited(key)
    if (acc) {
      setName(acc.name)
      setType(acc.type)
      setCurrency(acc.currency)
      setStart(String(acc.startingBalance))
      setIcon(acc.icon ?? '')
      setColor(acc.color ?? COLORS[0])
    } else {
      setName('')
      setType('card')
      setCurrency('RUB')
      setStart('0')
      setIcon('')
      setColor(COLORS[0])
    }
  }

  const inUse = acc ? txs.some((x) => x.accountId === acc.id || x.toAccountId === acc.id) : false

  const save = async () => {
    if (!name.trim()) return
    const a: Account = {
      id: acc?.id ?? uid(),
      name: name.trim(),
      type,
      currency,
      startingBalance: parseFloat(start) || 0,
      icon: icon.trim() || undefined,
      color,
      archived: acc?.archived,
    }
    await db.accounts.put(a)
    onClose()
  }

  const toggleArchive = async () => {
    if (!acc) return
    await db.accounts.update(acc.id, { archived: !acc.archived })
    onClose()
  }

  const remove = async () => {
    if (!acc || inUse) return
    if (!window.confirm(t('common.confirmDelete'))) return
    await db.accounts.delete(acc.id)
    onClose()
  }

  return (
    <Sheet open={editing !== null} onClose={onClose}>
      <h2 style={{ fontSize: 20, fontWeight: 900, marginBottom: 14 }}>{isNew ? t('acc.add') : t('acc.edit')}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input className="input" placeholder={t('common.name')} value={name} onChange={(e) => setName(e.target.value)} />
        <div style={{ display: 'flex', gap: 10 }}>
          <select className="input" value={type} onChange={(e) => setType(e.target.value as AccountType)} aria-label={t('acc.type')}>
            {TYPES.map((ty) => (
              <option key={ty} value={ty}>
                {ACCOUNT_TYPE_ICON[ty]} {t(`acc.type.${ty}`)}
              </option>
            ))}
          </select>
          <select className="input" style={{ width: 110 }} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} aria-label={t('acc.currency')}>
            <option value="RUB">₽ RUB</option>
            <option value="USD">$ USD</option>
          </select>
        </div>
        <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
          {t('acc.startingBalance')}
          <input className="input" type="number" inputMode="decimal" step="0.01" style={{ marginTop: 6 }} value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input className="input" style={{ width: 90, textAlign: 'center' }} placeholder="💳" maxLength={4} value={icon} onChange={(e) => setIcon(e.target.value)} aria-label={t('cats.icon')} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                aria-label={c}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: c,
                  border: color === c ? '3px solid var(--green-strong)' : '3px solid transparent',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </div>
        {acc && inUse && (
          <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 700 }}>{t('acc.inUse')}</div>
        )}
        <div style={{ display: 'flex', gap: 10 }}>
          {acc && (
            <button className="btn btn-ghost" onClick={toggleArchive}>
              {acc.archived ? t('acc.unarchive') : t('acc.archive')}
            </button>
          )}
          {acc && !inUse && (
            <button className="btn btn-danger-outline" onClick={remove}>
              {t('common.delete')}
            </button>
          )}
          <button className="btn btn-green" style={{ flex: 1, opacity: name.trim() ? 1 : 0.5 }} disabled={!name.trim()} onClick={save}>
            {t('common.save')}
          </button>
        </div>
      </div>
    </Sheet>
  )
}
