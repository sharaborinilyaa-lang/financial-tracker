import { useMemo } from 'react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { useApp } from '../state/AppContext'
import { useAccounts, useBudgets, useCategories, useTransactions } from '../state/hooks'
import type { Transaction } from '../types'
import type { TabKey } from '../components/TabBar'
import { TxRow, ACCOUNT_TYPE_ICON } from '../components/TxRow'
import { fmtMoney, toRUB } from '../lib/money'
import { addDays, monthOf, todayStr } from '../lib/dates'
import {
  accountBalance,
  accountsById,
  capitalSeries,
  freeToday,
  monthTotals,
  pctChange,
  totalCapitalRUB,
} from '../lib/calc'
import { backupReminderDue } from '../lib/backup'

const STATUS_EMOJI = { ok: '🙂', warn: '😬', over: '🥵', none: '🤔' } as const
const STATUS_COLOR = { ok: 'var(--green-strong)', warn: 'var(--amber)', over: 'var(--pink)', none: 'var(--muted)' } as const

export function Dashboard({
  goTab,
  onOpenTx,
  onOpenSettings,
  onAdd,
  onAddAccount,
}: {
  goTab: (t: TabKey) => void
  onOpenTx: (tx: Transaction) => void
  onOpenSettings: () => void
  onAdd: () => void
  onAddAccount: () => void
}) {
  const { t, settings, locale } = useApp()
  const accounts = useAccounts()
  const txs = useTransactions()
  const budgets = useBudgets()
  const categories = useCategories()

  const today = todayStr()
  const month = monthOf(today)
  const rate = settings.exchangeRate
  const accs = useMemo(() => accountsById(accounts), [accounts])
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const { income, expense } = useMemo(() => monthTotals(txs, accs, month, rate), [txs, accs, month, rate])
  const totalLimitRUB = useMemo(
    () => budgets.reduce((s, b) => s + toRUB(b.monthlyLimit, b.currency, rate), 0),
    [budgets, rate],
  )
  const spentTodayRUB = useMemo(
    () =>
      txs
        .filter((x) => x.type === 'expense' && x.date === today)
        .reduce((s, x) => s + toRUB(x.amount, accs.get(x.accountId)?.currency ?? 'RUB', rate), 0),
    [txs, accs, today, rate],
  )
  const ft = freeToday(totalLimitRUB, expense, spentTodayRUB, today)

  const capital = useMemo(() => totalCapitalRUB(accounts, txs, rate), [accounts, txs, rate])
  const series = useMemo(
    () => capitalSeries(accounts, txs, rate, addDays(today, -90), today),
    [accounts, txs, rate, today],
  )
  const pct3m = series.length ? pctChange(series[0].value, series[series.length - 1].value) : null

  const recent = useMemo(
    () => [...txs].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date < a.date ? -1 : 1)).slice(0, 5),
    [txs],
  )

  const monthLabel = useMemo(() => {
    const s = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date())
    return s.charAt(0).toUpperCase() + s.slice(1)
  }, [locale])

  const subtitle = ft.status === 'over' ? t('greet.over') : ft.status === 'warn' ? t('greet.warn') : t('greet.ok')
  const active = accounts.filter((a) => !a.archived)
  const showReminder = backupReminderDue(settings.lastBackupAt, txs.length > 0)

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 24, fontWeight: 900 }}>{t('greet.hello', { name: settings.userName })} 👋</h1>
          <div style={{ color: 'var(--muted)', fontWeight: 700, fontSize: 13.5 }}>
            {monthLabel} · {subtitle}
          </div>
        </div>
        <button
          onClick={onOpenSettings}
          aria-label={t('settings.title')}
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            border: 'none',
            background: 'var(--green-soft)',
            fontSize: 22,
            cursor: 'pointer',
          }}
        >
          🦊
        </button>
      </header>

      {showReminder && (
        <button
          className="banner"
          style={{ background: 'var(--amber-soft)', color: 'var(--amber)', border: 'none', textAlign: 'left', cursor: 'pointer' }}
          onClick={onOpenSettings}
        >
          💾 {t('backup.reminder')}
        </button>
      )}

      <button
        className="card"
        onClick={() => goTab('budget')}
        style={{ padding: 18, textAlign: 'left', cursor: 'pointer', width: '100%' }}
      >
        <div className="section-label">{t('dash.freeToday')}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0' }}>
          <span style={{ fontSize: 38, fontWeight: 900, color: STATUS_COLOR[ft.status] }}>
            {ft.status === 'none' ? '—' : fmtMoney(Math.max(ft.free, 0), 'RUB', settings.language)}
          </span>
          <span style={{ fontSize: 26 }}>{STATUS_EMOJI[ft.status]}</span>
        </div>
        <div style={{ color: 'var(--muted)', fontWeight: 700, fontSize: 13.5 }}>
          {ft.status === 'none' ? t('dash.canSpend.noBudget') + ' →' : t(`dash.canSpend.${ft.status}`)}
        </div>
      </button>

      <div style={{ display: 'flex', gap: 10 }}>
        <div className="pill" style={{ background: 'var(--green-soft)', color: 'var(--green-strong)', flex: 1, display: 'flex', justifyContent: 'space-between' }}>
          <span>{t('dash.income')}</span>
          <span>{fmtMoney(income, 'RUB', settings.language)}</span>
        </div>
        <div className="pill" style={{ background: 'var(--pink-soft)', color: 'var(--pink)', flex: 1, display: 'flex', justifyContent: 'space-between' }}>
          <span>{t('dash.expense')}</span>
          <span>{fmtMoney(expense, 'RUB', settings.language)}</span>
        </div>
      </div>

      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
          <span className="section-label">{t('dash.accounts')}</span>
          <button
            onClick={() => goTab(settings.enabledTabs.includes('accounts') ? 'accounts' : 'more')}
            style={{ border: 'none', background: 'none', color: 'var(--green-strong)', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
          >
            {t('common.all')}
          </button>
        </div>
        <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
          {active.map((a) => (
            <div key={a.id} className="card" style={{ padding: 14, minWidth: 150, flex: 'none' }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: a.color ?? 'var(--chip)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                  marginBottom: 8,
                }}
              >
                {a.icon ?? ACCOUNT_TYPE_ICON[a.type]}
              </div>
              <div style={{ color: 'var(--muted)', fontWeight: 700, fontSize: 12.5 }}>{a.name}</div>
              <div style={{ fontWeight: 900, fontSize: 17 }}>
                {fmtMoney(accountBalance(a, txs), a.currency, settings.language)}
              </div>
            </div>
          ))}
          <button
            className="card"
            onClick={onAddAccount}
            style={{ padding: 14, minWidth: 96, flex: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, color: 'var(--green-strong)' }}
          >
            <span style={{ fontSize: 26, fontWeight: 900 }}>＋</span>
            <span style={{ fontWeight: 800, fontSize: 12.5 }}>{t('dash.newAcc')}</span>
          </button>
        </div>
      </section>

      <section className="card" style={{ padding: 18, paddingBottom: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span className="section-label">{t('dash.capital')}</span>
          {pct3m !== null && (
            <span style={{ color: pct3m >= 0 ? 'var(--green-strong)' : 'var(--pink)', fontWeight: 800, fontSize: 13 }}>
              {pct3m >= 0 ? '+' : ''}
              {pct3m.toLocaleString(locale)} % {t('dash.capital3m')}
            </span>
          )}
        </div>
        <div style={{ fontWeight: 900, fontSize: 22, margin: '4px 0' }}>{fmtMoney(capital, 'RUB', settings.language)}</div>
        <div style={{ height: 64 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="cap" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--green)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--green)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="value" stroke="var(--green)" strokeWidth={2.5} fill="url(#cap)" isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
          <span className="section-label">{t('dash.recent')}</span>
          <button
            onClick={() => goTab('transactions')}
            style={{ border: 'none', background: 'none', color: 'var(--green-strong)', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
          >
            {t('common.all')}
          </button>
        </div>
        {recent.length === 0 ? (
          <button
            className="card"
            onClick={onAdd}
            style={{ padding: 18, color: 'var(--muted)', fontWeight: 700, textAlign: 'center', width: '100%', cursor: 'pointer' }}
          >
            {t('dash.emptyTx')}
          </button>
        ) : (
          recent.map((tx) => <TxRow key={tx.id} tx={tx} accounts={accs} categories={catMap} onClick={() => onOpenTx(tx)} />)
        )}
      </section>
    </div>
  )
}
