import { useMemo, useState } from 'react'
import { db, uid } from '../db/db'
import { useApp } from '../state/AppContext'
import { useAccounts, useBudgets, useCategories, useTransactions } from '../state/hooks'
import type { Budget, Category, Currency } from '../types'
import { Sheet } from '../components/Sheet'
import { accountsById, budgetSpent, budgetStatus, freeToday, monthTotals } from '../lib/calc'
import { fmtMoney, toRUB } from '../lib/money'
import { monthOf, todayStr } from '../lib/dates'

const STATUS_BAR = { ok: 'var(--green)', warn: 'var(--amber)', over: 'var(--pink)' } as const

export function Budgets() {
  const { t, settings, catName } = useApp()
  const budgets = useBudgets()
  const categories = useCategories()
  const txs = useTransactions()
  const accounts = useAccounts()
  const [editCat, setEditCat] = useState<Category | null>(null)

  const rate = settings.exchangeRate
  const today = todayStr()
  const month = monthOf(today)
  const accs = useMemo(() => accountsById(accounts), [accounts])
  const budgetByCat = useMemo(() => new Map(budgets.map((b) => [b.categoryId, b])), [budgets])
  const topExpenseCats = categories.filter((c) => c.kind === 'expense' && !c.parentId)

  const totalLimitRUB = budgets.reduce((s, b) => s + toRUB(b.monthlyLimit, b.currency, rate), 0)
  const { expense } = monthTotals(txs, accs, month, rate)
  const spentTodayRUB = txs
    .filter((x) => x.type === 'expense' && x.date === today)
    .reduce((s, x) => s + toRUB(x.amount, accs.get(x.accountId)?.currency ?? 'RUB', rate), 0)
  const ft = freeToday(totalLimitRUB, expense, spentTodayRUB, today)

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h1 style={{ fontSize: 24, fontWeight: 900 }}>{t('budget.title')}</h1>

      {budgets.length === 0 ? (
        <div className="card" style={{ padding: 18, color: 'var(--muted)', fontWeight: 700 }}>{t('budget.empty')}</div>
      ) : (
        <section className="card" style={{ padding: 18, display: 'flex', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <div className="section-label">{t('budget.total')}</div>
            <div style={{ fontWeight: 900, fontSize: 18 }}>{fmtMoney(totalLimitRUB, 'RUB', settings.language)}</div>
          </div>
          <div style={{ flex: 1 }}>
            <div className="section-label">{t('budget.spent')}</div>
            <div style={{ fontWeight: 900, fontSize: 18 }}>{fmtMoney(expense, 'RUB', settings.language)}</div>
          </div>
          <div style={{ flex: 1 }}>
            <div className="section-label">{t('dash.freeToday')}</div>
            <div style={{ fontWeight: 900, fontSize: 18, color: ft.status === 'none' ? 'var(--muted)' : ft.status === 'ok' ? 'var(--green-strong)' : ft.status === 'warn' ? 'var(--amber)' : 'var(--pink)' }}>
              {ft.status === 'none' ? '—' : fmtMoney(Math.max(ft.free, 0), 'RUB', settings.language)}
            </div>
          </div>
        </section>
      )}

      <div className="card" style={{ padding: '8px 14px' }}>
        {topExpenseCats.map((c) => {
          const b = budgetByCat.get(c.id)
          const spent = b ? budgetSpent(b, categories, txs, accs, month, rate) : 0
          const status = b ? budgetStatus(spent, b.monthlyLimit) : 'ok'
          const ratio = b && b.monthlyLimit > 0 ? Math.min(1, spent / b.monthlyLimit) : 0
          return (
            <button key={c.id} className="tx-row" style={{ alignItems: 'flex-start' }} onClick={() => setEditCat(c)}>
              <div className="tx-ico" style={{ background: c.color }}>{c.icon}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontWeight: 800, fontSize: 15 }}>{catName(c)}</span>
                  {b ? (
                    <span style={{ fontWeight: 800, fontSize: 13.5, color: status === 'over' ? 'var(--pink)' : 'var(--muted)' }}>
                      {fmtMoney(spent, b.currency, settings.language)} / {fmtMoney(b.monthlyLimit, b.currency, settings.language)}
                    </span>
                  ) : (
                    <span style={{ fontWeight: 800, fontSize: 13.5, color: 'var(--green-strong)' }}>{t('budget.setLimit')}</span>
                  )}
                </div>
                {b && (
                  <div className="progress-track" style={{ marginTop: 8 }}>
                    <div className="progress-fill" style={{ width: `${ratio * 100}%`, background: STATUS_BAR[status] }} />
                  </div>
                )}
              </div>
            </button>
          )
        })}
      </div>

      <BudgetSheet cat={editCat} budget={editCat ? budgetByCat.get(editCat.id) : undefined} onClose={() => setEditCat(null)} />
    </div>
  )
}

function BudgetSheet({ cat, budget, onClose }: { cat: Category | null; budget?: Budget; onClose: () => void }) {
  const { t, catName } = useApp()
  const [limit, setLimit] = useState('')
  const [currency, setCurrency] = useState<Currency>('RUB')
  const [inited, setInited] = useState<string | null>(null)

  const key = cat ? cat.id : null
  if (key !== inited) {
    setInited(key)
    setLimit(budget ? String(budget.monthlyLimit) : '')
    setCurrency(budget?.currency ?? 'RUB')
  }

  const save = async () => {
    if (!cat) return
    const val = parseFloat(limit) || 0
    if (val <= 0) return
    await db.budgets.put({ id: budget?.id ?? uid(), categoryId: cat.id, monthlyLimit: val, currency })
    onClose()
  }

  const remove = async () => {
    if (budget) await db.budgets.delete(budget.id)
    onClose()
  }

  return (
    <Sheet open={cat !== null} onClose={onClose}>
      {cat && (
        <>
          <h2 style={{ fontSize: 20, fontWeight: 900, marginBottom: 14 }}>
            {cat.icon} {catName(cat)}
          </h2>
          <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
            {t('budget.monthly')}
            <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
              <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} autoFocus />
              <select className="input" style={{ width: 110 }} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
                <option value="RUB">₽ RUB</option>
                <option value="USD">$ USD</option>
              </select>
            </div>
          </label>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            {budget && (
              <button className="btn btn-danger-outline" onClick={remove}>
                {t('budget.removeLimit')}
              </button>
            )}
            <button className="btn btn-green" style={{ flex: 1, opacity: parseFloat(limit) > 0 ? 1 : 0.5 }} disabled={!(parseFloat(limit) > 0)} onClick={save}>
              {t('common.save')}
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}
