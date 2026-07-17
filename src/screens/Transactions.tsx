import { useMemo } from 'react'
import { db } from '../db/db'
import { useApp } from '../state/AppContext'
import { useAccounts, useCategories, useTransactions } from '../state/hooks'
import type { Transaction } from '../types'
import { TxRow } from '../components/TxRow'
import { accountsById } from '../lib/calc'
import { toRUB, fmtMoney } from '../lib/money'
import { addDays, todayStr } from '../lib/dates'

export function Transactions({ onOpenTx, onAdd }: { onOpenTx: (tx: Transaction) => void; onAdd: () => void }) {
  const { t, settings, locale } = useApp()
  const txs = useTransactions()
  const accounts = useAccounts()
  const categories = useCategories()
  const accs = useMemo(() => accountsById(accounts), [accounts])
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const groups = useMemo(() => {
    const sorted = [...txs].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1))
    const byDate = new Map<string, Transaction[]>()
    for (const tx of sorted) {
      const arr = byDate.get(tx.date) ?? []
      arr.push(tx)
      byDate.set(tx.date, arr)
    }
    return [...byDate.entries()]
  }, [txs])

  const today = todayStr()
  const yesterday = addDays(today, -1)
  const dayLabel = (date: string) => {
    if (date === today) return t('common.today')
    if (date === yesterday) return t('common.yesterday')
    const [y, m, d] = date.split('-').map(Number)
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d))
  }

  const dayNet = (list: Transaction[]) => {
    let net = 0
    for (const x of list) {
      const cur = accs.get(x.accountId)?.currency ?? 'RUB'
      if (x.type === 'income') net += toRUB(x.amount, cur, settings.exchangeRate)
      else if (x.type === 'expense') net -= toRUB(x.amount, cur, settings.exchangeRate)
    }
    return Math.round(net * 100) / 100
  }

  const remove = async (tx: Transaction) => {
    if (!window.confirm(t('common.confirmDelete'))) return
    await db.transactions.delete(tx.id)
  }

  return (
    <div className="screen">
      <h1 style={{ fontSize: 24, fontWeight: 900, marginBottom: 12 }}>{t('tx.title')}</h1>
      {groups.length === 0 && (
        <button
          className="card"
          onClick={onAdd}
          style={{ padding: 24, color: 'var(--muted)', fontWeight: 700, textAlign: 'center', width: '100%', cursor: 'pointer' }}
        >
          {t('tx.empty')}
        </button>
      )}
      {groups.map(([date, list]) => {
        const net = dayNet(list)
        return (
          <section key={date} style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 4px 2px' }}>
              <span className="section-label">{dayLabel(date)}</span>
              {net !== 0 && (
                <span style={{ fontWeight: 800, fontSize: 12.5, color: net > 0 ? 'var(--green-strong)' : 'var(--muted)' }}>
                  {fmtMoney(net, 'RUB', settings.language, { sign: true })}
                </span>
              )}
            </div>
            <div className="card" style={{ padding: '4px 10px' }}>
              {list.map((tx) => (
                <TxRow
                  key={tx.id}
                  tx={tx}
                  accounts={accs}
                  categories={catMap}
                  onClick={() => onOpenTx(tx)}
                  onDelete={() => remove(tx)}
                />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
