import { useEffect, useMemo, useState } from 'react'
import { db, uid } from '../db/db'
import type { Transaction, TxType } from '../types'
import { useApp } from '../state/AppContext'
import { useAccounts, useCategories } from '../state/hooks'
import { Sheet } from '../components/Sheet'
import { Keypad, keypadValueToNumber } from '../components/Keypad'
import { ACCOUNT_TYPE_ICON } from '../components/TxRow'
import { convert, fmtNumber } from '../lib/money'
import { todayStr } from '../lib/dates'

export function QuickAdd({
  open,
  onClose,
  edit,
  presetType,
}: {
  open: boolean
  onClose: () => void
  edit?: Transaction | null
  presetType?: TxType
}) {
  const { t, settings, catName } = useApp()
  const accounts = useAccounts()
  const categories = useCategories()
  const active = accounts.filter((a) => !a.archived)

  const [type, setType] = useState<TxType>('expense')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState<string | undefined>()
  const [accountId, setAccountId] = useState<string | undefined>()
  const [toAccountId, setToAccountId] = useState<string | undefined>()
  const [toAmount, setToAmount] = useState('')
  const [toAmountTouched, setToAmountTouched] = useState(false)
  const [date, setDate] = useState(todayStr())
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setToAmountTouched(false)
    if (edit) {
      setType(edit.type)
      setAmount(String(edit.amount))
      setCategoryId(edit.categoryId)
      setAccountId(edit.accountId)
      setToAccountId(edit.toAccountId)
      setToAmount(edit.toAmount != null ? String(edit.toAmount) : '')
      setDate(edit.date)
      setNote(edit.note ?? '')
    } else {
      setType(presetType ?? 'expense')
      setAmount('')
      setCategoryId(undefined)
      setAccountId(undefined)
      setToAccountId(undefined)
      setToAmount('')
      setDate(todayStr())
      setNote('')
    }
  }, [open, edit, presetType])

  const cats = useMemo(
    () => categories.filter((c) => c.kind === (type === 'income' ? 'income' : 'expense')),
    [categories, type],
  )
  const effCategoryId = categoryId ?? cats[0]?.id
  const effAccountId = accountId ?? active[0]?.id
  const fromAcc = active.find((a) => a.id === effAccountId) ?? accounts.find((a) => a.id === effAccountId)
  const effToAccountId = toAccountId ?? active.find((a) => a.id !== effAccountId)?.id
  const toAcc = active.find((a) => a.id === effToAccountId)
  const cross = type === 'transfer' && fromAcc && toAcc && fromAcc.currency !== toAcc.currency

  const amountNum = keypadValueToNumber(amount)
  const suggestedTo = cross && fromAcc && toAcc ? convert(amountNum, fromAcc.currency, toAcc.currency, settings.exchangeRate) : 0
  const effToAmount = toAmountTouched && toAmount !== '' ? parseFloat(toAmount) : suggestedTo

  const save = async () => {
    if (amountNum <= 0 || !fromAcc) return
    if (type !== 'transfer' && !effCategoryId) {
      setError(t('qa.pickCategory'))
      return
    }
    if (type === 'transfer' && (!toAcc || toAcc.id === fromAcc.id)) {
      setError(t('qa.pickAccounts'))
      return
    }
    const tx: Transaction = {
      id: edit?.id ?? uid(),
      type,
      date,
      accountId: fromAcc.id,
      toAccountId: type === 'transfer' ? toAcc!.id : undefined,
      toAmount: cross ? Math.round((effToAmount || 0) * 100) / 100 : undefined,
      categoryId: type !== 'transfer' ? effCategoryId : undefined,
      amount: amountNum,
      note: note.trim() || undefined,
      createdAt: edit?.createdAt ?? Date.now(),
    }
    await db.transactions.put(tx)
    onClose()
  }

  const remove = async () => {
    if (!edit) return
    if (!window.confirm(t('common.confirmDelete'))) return
    await db.transactions.delete(edit.id)
    onClose()
  }

  const saveLabel =
    type === 'expense' ? t('qa.saveExpense') : type === 'income' ? t('qa.saveIncome') : t('qa.saveTransfer')
  const cur = fromAcc?.currency ?? 'RUB'
  const displayAmount = amount === '' ? '0' : amount.replace('.', ',')

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="seg" role="tablist">
        {(['expense', 'income', 'transfer'] as TxType[]).map((k) => (
          <button
            key={k}
            className={`${type === k ? 'active' : ''} ${k === 'expense' ? 'exp' : k === 'income' ? 'inc' : ''}`}
            onClick={() => {
              setType(k)
              setCategoryId(undefined)
              setError('')
            }}
          >
            {t(`qa.${k}`)}
          </button>
        ))}
      </div>

      <div style={{ textAlign: 'center', margin: '18px 0 10px' }}>
        <span style={{ fontSize: 44, fontWeight: 900 }}>{displayAmount}</span>
        <span style={{ fontSize: 28, fontWeight: 800, color: 'var(--muted)', marginLeft: 6 }}>
          {cur === 'USD' ? '$' : '₽'}
        </span>
      </div>

      {type !== 'transfer' && (
        <div className="cat-grid" style={{ marginBottom: 14 }}>
          {cats.map((c) => (
            <button
              key={c.id}
              className={`cat-cell ${effCategoryId === c.id ? 'selected' : ''}`}
              onClick={() => setCategoryId(c.id)}
            >
              <span className="cat-ico" style={{ background: c.color }}>
                {c.icon}
              </span>
              <span className="lbl">{catName(c)}</span>
            </button>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <select
          className="chip"
          aria-label={type === 'transfer' ? t('qa.from') : t('acc.title')}
          value={effAccountId ?? ''}
          onChange={(e) => setAccountId(e.target.value)}
        >
          {accounts
            .filter((a) => !a.archived || a.id === effAccountId)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {(a.icon ?? ACCOUNT_TYPE_ICON[a.type]) + ' ' + a.name + ' · ' + (a.currency === 'USD' ? '$' : '₽')}
              </option>
            ))}
        </select>
        {type === 'transfer' && (
          <select
            className="chip"
            aria-label={t('qa.to')}
            value={effToAccountId ?? ''}
            onChange={(e) => setToAccountId(e.target.value)}
          >
            {active
              .filter((a) => a.id !== effAccountId)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {(a.icon ?? ACCOUNT_TYPE_ICON[a.type]) + ' ' + a.name + ' · ' + (a.currency === 'USD' ? '$' : '₽')}
                </option>
              ))}
          </select>
        )}
        <input
          type="date"
          className="chip"
          value={date}
          max={todayStr()}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          aria-label="date"
        />
        <input
          className="chip"
          style={{ flex: 1, minWidth: 110 }}
          placeholder={t('qa.note')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      {cross && (
        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
            {t('qa.received')} ({toAcc!.currency === 'USD' ? '$' : '₽'})
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              style={{ marginTop: 6 }}
              value={toAmountTouched ? toAmount : String(suggestedTo || '')}
              onChange={(e) => {
                setToAmountTouched(true)
                setToAmount(e.target.value)
              }}
            />
          </label>
          <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700, marginTop: 4 }}>
            {t('qa.receivedHint')} · 1 $ = {fmtNumber(settings.exchangeRate, settings.language)} ₽
          </div>
        </div>
      )}

      <Keypad value={amount} onChange={setAmount} />

      {error && (
        <div className="banner" style={{ background: 'var(--pink-soft)', color: 'var(--pink)', marginTop: 12 }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        {edit && (
          <button className="btn btn-danger-outline" style={{ flex: 'none' }} onClick={remove}>
            {t('common.delete')}
          </button>
        )}
        <button
          className={`btn ${type === 'expense' ? 'btn-pink' : 'btn-green'}`}
          style={{ flex: 1, opacity: amountNum > 0 ? 1 : 0.5 }}
          disabled={amountNum <= 0}
          onClick={save}
        >
          {saveLabel}
        </button>
      </div>
    </Sheet>
  )
}
