import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
import { useApp } from '../state/AppContext'
import { useAccounts, useCategories, useTransactions } from '../state/hooks'
import { accountsById, capitalSeries, monthTotals, spentByCategoryRUB } from '../lib/calc'
import { fmtMoney } from '../lib/money'
import { addDays, addMonths, monthOf, todayStr } from '../lib/dates'

export function Reports() {
  const { t, settings, locale, catName } = useApp()
  const txs = useTransactions()
  const accounts = useAccounts()
  const categories = useCategories()
  const [month, setMonth] = useState(monthOf(todayStr()))

  const rate = settings.exchangeRate
  const accs = useMemo(() => accountsById(accounts), [accounts])
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const monthLabel = (m: string) => {
    const [y, mo] = m.split('-').map(Number)
    const s = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(y, mo - 1, 1))
    return s.charAt(0).toUpperCase() + s.slice(1)
  }

  const bars = useMemo(() => {
    const arr: Array<{ m: string; label: string; income: number; expense: number }> = []
    for (let i = 5; i >= 0; i--) {
      const m = addMonths(month, -i)
      const { income, expense } = monthTotals(txs, accs, m, rate)
      const [y, mo] = m.split('-').map(Number)
      arr.push({
        m,
        label: new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(y, mo - 1, 1)),
        income,
        expense,
      })
    }
    return arr
  }, [txs, accs, month, rate, locale])

  const donut = useMemo(() => {
    const spent = spentByCategoryRUB(txs, accs, month, rate)
    // подстатьи схлопываем в родителя
    const byTop = new Map<string, number>()
    for (const [catId, sum] of spent) {
      const c = catMap.get(catId)
      const topId = c?.parentId ?? catId
      byTop.set(topId, (byTop.get(topId) ?? 0) + sum)
    }
    return [...byTop.entries()]
      .map(([catId, value]) => ({ cat: catMap.get(catId), value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value)
  }, [txs, accs, month, rate, catMap])

  const trend = useMemo(() => {
    const today = todayStr()
    return capitalSeries(accounts, txs, rate, addDays(today, -90), today)
  }, [accounts, txs, rate])

  const hasData = txs.length > 0
  const FALLBACK_COLORS = ['#10b981', '#f59e0b', '#ff4d6d', '#60a5fa', '#a78bfa', '#f472b6', '#34d399', '#fbbf24']

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h1 style={{ fontSize: 24, fontWeight: 900 }}>{t('reports.title')}</h1>

      {!hasData ? (
        <div className="card" style={{ padding: 24, color: 'var(--muted)', fontWeight: 700, textAlign: 'center' }}>
          {t('reports.empty')}
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <button className="chip" style={{ cursor: 'pointer' }} onClick={() => setMonth(addMonths(month, -1))} aria-label="prev">
              <ChevronLeft size={18} />
            </button>
            <span style={{ fontWeight: 900, fontSize: 16 }}>{monthLabel(month)}</span>
            <button
              className="chip"
              style={{ cursor: 'pointer', visibility: month < monthOf(todayStr()) ? 'visible' : 'hidden' }}
              onClick={() => setMonth(addMonths(month, 1))}
              aria-label="next"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <section className="card" style={{ padding: 18 }}>
            <div className="section-label" style={{ marginBottom: 10 }}>{t('reports.incomeVsExpense')}</div>
            <div style={{ height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bars} margin={{ top: 4, right: 0, bottom: 0, left: -18 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fontWeight: 700, fill: 'var(--muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v, name) => [fmtMoney(Number(v ?? 0), 'RUB', settings.language), name === 'income' ? t('dash.income') : t('dash.expense')]}
                    labelFormatter={() => ''}
                    contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, fontWeight: 700 }}
                  />
                  <Bar dataKey="income" fill="var(--green)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="expense" fill="var(--pink)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="card" style={{ padding: 18 }}>
            <div className="section-label" style={{ marginBottom: 10 }}>{t('reports.byCategory')}</div>
            {donut.length === 0 ? (
              <div style={{ color: 'var(--muted)', fontWeight: 700, textAlign: 'center', padding: 12 }}>{t('reports.empty')}</div>
            ) : (
              <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                <div style={{ width: 150, height: 150, flex: 'none' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={donut} dataKey="value" innerRadius={45} outerRadius={70} paddingAngle={2} isAnimationActive={false}>
                        {donut.map((d, i) => (
                          <Cell key={i} fill={d.cat?.color ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length]} stroke="none" />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                  {donut.slice(0, 6).map((d, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, fontWeight: 700 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {d.cat?.icon} {catName(d.cat)}
                      </span>
                      <span style={{ color: 'var(--muted)' }}>{fmtMoney(d.value, 'RUB', settings.language)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="card" style={{ padding: 18 }}>
            <div className="section-label" style={{ marginBottom: 10 }}>{t('reports.capitalTrend')}</div>
            <div style={{ height: 140 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="cap2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--green)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--green)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <Tooltip
                    formatter={(v) => [fmtMoney(Number(v ?? 0), 'RUB', settings.language), '']}
                    labelFormatter={(l) => String(l)}
                    contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, fontWeight: 700 }}
                  />
                  <Area type="monotone" dataKey="value" stroke="var(--green)" strokeWidth={2.5} fill="url(#cap2)" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
