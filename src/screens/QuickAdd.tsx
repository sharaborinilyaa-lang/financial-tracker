import { useEffect, useMemo, useState } from 'react'
import { db, uid } from '../db/db'
import type { Account, Transaction, TxType } from '../types'
import { useApp } from '../state/AppContext'
import { useAccounts, useCategories, useTransactions } from '../state/hooks'
import { Sheet } from '../components/Sheet'
import { Keypad, keypadValueToNumber } from '../components/Keypad'
import { ACCOUNT_TYPE_ICON } from '../components/TxRow'
import { convert, fmtMoney, fmtNumber } from '../lib/money'
import { addDays, todayStr } from '../lib/dates'
import { accountBalance, frequentExpenses } from '../lib/calc'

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
  const txs = useTransactions()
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

  // сетка категорий: родители по порядку, подстатьи сразу за родителем
  const cats = useMemo(() => {
    const ofKind = categories.filter((c) => c.kind === (type === 'income' ? 'income' : 'expense'))
    const tops = ofKind.filter((c) => !c.parentId)
    return tops.flatMap((p) => [p, ...ofKind.filter((c) => c.parentId === p.id)])
  }, [categories, type])

  const effCategoryId = categoryId ?? cats[0]?.id
  const effAccountId = accountId ?? active[0]?.id
  const fromAcc = accounts.find((a) => a.id === effAccountId)
  const effToAccountId = toAccountId ?? active.find((a) => a.id !== effAccountId)?.id
  const toAcc = active.find((a) => a.id === effToAccountId)
  const cross = type === 'transfer' && fromAcc && toAcc && fromAcc.currency !== toAcc.currency

  const amountNum = keypadValueToNumber(amount)
  const suggestedTo = cross && fromAcc && toAcc ? convert(amountNum, fromAcc.currency, toAcc.currency, settings.exchangeRate) : 0
  const effToAmount = toAmountTouched && toAmount !== '' ? parseFloat(toAmount) : suggestedTo

  const frequent = useMemo(() => {
    if (edit) return []
    const list = frequentExpenses(txs, addDays(todayStr(), -90))
    return list.filter((f) => categories.some((c) => c.id === f.categoryId) && active.some((a) => a.id === f.accountId))
  }, [txs, categories, active, edit])

  const types: TxType[] =
    active.length >= 2 || edit?.type === 'transfer'
      ? ['expense', 'income', 'transfer']
      : ['expense', 'income']

  const balances = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of accounts) m.set(a.id, accountBalance(a, txs))
    return m
  }, [accounts, txs])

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

  const walletChips = (
    selectedId: string | undefined,
    onPick: (id: string) => void,
    exclude?: string,
    label?: string,
  ) => (
    <div style={{ marginBottom: 10 }}>
      {label && (
        <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
          {label}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
        {accounts
          .filter((a) => (!a.archived || a.id === selectedId) && a.id !== exclude)
          .map((a: Account) => (
            <button
              key={a.id}
              className={`wallet-chip ${selectedId === a.id ? 'selected' : ''}`}
              onClick={() => onPick(a.id)}
            >
              <span style={{ fontWeight: 800, fontSize: 13, whiteSpace: 'nowrap' }}>
                {(a.icon ?? ACCOUNT_TYPE_ICON[a.type]) + ' ' + a.name}
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                {fmtMoney(balances.get(a.id) ?? 0, a.currency, settings.language)}
              </span>
            </button>
          ))}
      </div>
    </div>
  )

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="seg" role="tablist">
        {types.map((k) => (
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

      <div style={{ textAlign: 'center', margin: '16px 0 10px' }}>
        <span style={{ fontSize: 44, fontWeight: 900 }}>{displayAmount}</span>
        <span style={{ fontSize: 28, fontWeight: 800, color: 'var(--muted)', marginLeft: 6 }}>
          {cur === 'USD' ? '$' : '₽'}
        </span>
      </div>

      {type === 'expense' && frequent.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
            {t('qa.frequent')}
          </div>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
            {frequent.map((f, i) => {
              const c = categories.find((x) => x.id === f.categoryId)!
              const a = accounts.find((x) => x.id === f.accountId)!
              return (
                <button
                  key={i}
                  className="chip"
                  style={{ cursor: 'pointer', whiteSpace: 'nowrap', flex: 'none' }}
                  onClick={() => {
                    setCategoryId(f.categoryId)
                    setAccountId(f.accountId)
                    setAmount(String(f.amount))
                  }}
                >
                  {c.icon} {catName(c)} · {fmtMoney(f.amount, a.currency, settings.language)}
                </button>
              )
            })}
          </div>
        </div>
      )}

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
              <span className="lbl">{(c.parentId ? '↳ ' : '') + catName(c)}</span>
            </button>
          ))}
        </div>
      )}

      {type === 'transfer' ? (
        <>
          {walletChips(effAccountId, (id) => {
            setAccountId(id)
            if (id === effToAccountId) setToAccountId(undefined)
          }, undefined, t('qa.from'))}
          {walletChips(effToAccountId, setToAccountId, effAccountId, t('qa.to'))}
        </>
      ) : (
        walletChips(effAccountId, setAccountId)
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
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
