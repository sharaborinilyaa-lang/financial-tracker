import { useState } from 'react'
import { Plus } from 'lucide-react'
import { db, uid } from '../db/db'
import { useApp } from '../state/AppContext'
import { useGoals } from '../state/hooks'
import type { Currency, Goal } from '../types'
import { Sheet } from '../components/Sheet'
import { goalProgress } from '../lib/calc'
import { fmtMoney, round2 } from '../lib/money'

export function Goals() {
  const { t, settings, locale } = useApp()
  const goals = useGoals()
  const [editing, setEditing] = useState<Goal | 'new' | null>(null)
  const [topUp, setTopUp] = useState<Goal | null>(null)
  const [celebrate, setCelebrate] = useState<Goal | null>(null)

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ fontSize: 24, fontWeight: 900 }}>{t('goals.title')}</h1>
        <button className="btn btn-ghost" style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 6 }} onClick={() => setEditing('new')}>
          <Plus size={18} /> {t('goals.add')}
        </button>
      </div>

      {goals.length === 0 && (
        <div className="card" style={{ padding: 24, color: 'var(--muted)', fontWeight: 700, textAlign: 'center' }}>
          {t('goals.empty')}
        </div>
      )}

      {goals.map((g) => {
        const p = goalProgress(g)
        return (
          <section key={g.id} className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <button style={{ border: 'none', background: 'none', fontWeight: 900, fontSize: 17, cursor: 'pointer', color: 'var(--text)', padding: 0 }} onClick={() => setEditing(g)}>
                {g.done ? '✅ ' : '🎯 '}
                {g.name}
              </button>
              <span style={{ fontWeight: 800, color: 'var(--green-strong)' }}>{Math.round(p * 100)} %</span>
            </div>
            <div className="progress-track" style={{ margin: '10px 0' }}>
              <div className="progress-fill" style={{ width: `${p * 100}%`, background: g.done ? 'var(--green-strong)' : 'var(--green)' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ color: 'var(--muted)', fontWeight: 700, fontSize: 13 }}>
                {t('goals.progress', {
                  current: fmtMoney(g.currentAmount, g.currency, settings.language),
                  target: fmtMoney(g.targetAmount, g.currency, settings.language),
                })}
                {g.deadline && ` · ${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(g.deadline))}`}
              </div>
              {!g.done && (
                <button className="btn btn-green" style={{ minHeight: 40, fontSize: 14, padding: '0 16px' }} onClick={() => setTopUp(g)}>
                  {t('goals.topUp')}
                </button>
              )}
            </div>
            {g.done && <div style={{ marginTop: 8, fontWeight: 800, color: 'var(--green-strong)' }}>{t('goals.done')}</div>}
          </section>
        )
      })}

      <GoalSheet editing={editing} onClose={() => setEditing(null)} />
      <TopUpSheet goal={topUp} onClose={() => setTopUp(null)} onReached={(g) => setCelebrate(g)} />

      {celebrate && (
        <div className="sheet-overlay" onClick={() => setCelebrate(null)} style={{ alignItems: 'center' }}>
          <div className="card" style={{ padding: 32, textAlign: 'center', margin: 24 }}>
            <div style={{ fontSize: 56 }}>🎉</div>
            <div style={{ fontWeight: 900, fontSize: 20, margin: '8px 0' }}>{t('goals.done')}</div>
            <div style={{ color: 'var(--muted)', fontWeight: 700 }}>{celebrate.name}</div>
            <button className="btn btn-green" style={{ marginTop: 16, width: '100%' }} onClick={() => setCelebrate(null)}>
              {t('common.done')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function GoalSheet({ editing, onClose }: { editing: Goal | 'new' | null; onClose: () => void }) {
  const { t } = useApp()
  const isNew = editing === 'new'
  const goal = isNew || !editing ? null : editing

  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [current, setCurrent] = useState('0')
  const [currency, setCurrency] = useState<Currency>('RUB')
  const [deadline, setDeadline] = useState('')
  const [inited, setInited] = useState<string | null>(null)

  const key = editing === null ? null : isNew ? 'new' : goal!.id
  if (key !== inited) {
    setInited(key)
    setName(goal?.name ?? '')
    setTarget(goal ? String(goal.targetAmount) : '')
    setCurrent(goal ? String(goal.currentAmount) : '0')
    setCurrency(goal?.currency ?? 'RUB')
    setDeadline(goal?.deadline ?? '')
  }

  const save = async () => {
    const tgt = parseFloat(target) || 0
    if (!name.trim() || tgt <= 0) return
    const cur = parseFloat(current) || 0
    await db.goals.put({
      id: goal?.id ?? uid(),
      name: name.trim(),
      targetAmount: tgt,
      currentAmount: round2(cur),
      currency,
      deadline: deadline || undefined,
      done: cur >= tgt,
    })
    onClose()
  }

  const remove = async () => {
    if (!goal) return
    if (!window.confirm(t('common.confirmDelete'))) return
    await db.goals.delete(goal.id)
    onClose()
  }

  const valid = name.trim() && parseFloat(target) > 0

  return (
    <Sheet open={editing !== null} onClose={onClose}>
      <h2 style={{ fontSize: 20, fontWeight: 900, marginBottom: 14 }}>{isNew ? t('goals.add') : t('goals.edit')}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input className="input" placeholder={t('common.name')} value={name} onChange={(e) => setName(e.target.value)} />
        <div style={{ display: 'flex', gap: 10 }}>
          <label style={{ flex: 1, fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
            {t('goals.target')}
            <input className="input" type="number" inputMode="decimal" min="0" style={{ marginTop: 6 }} value={target} onChange={(e) => setTarget(e.target.value)} />
          </label>
          <label style={{ flex: 1, fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
            {t('goals.current')}
            <input className="input" type="number" inputMode="decimal" min="0" style={{ marginTop: 6 }} value={current} onChange={(e) => setCurrent(e.target.value)} />
          </label>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <select className="input" style={{ width: 110 }} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
            <option value="RUB">₽ RUB</option>
            <option value="USD">$ USD</option>
          </select>
          <label style={{ flex: 1, fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
            {t('goals.deadline')}
            <input className="input" type="date" style={{ marginTop: 6 }} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </label>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {goal && (
            <button className="btn btn-danger-outline" onClick={remove}>
              {t('common.delete')}
            </button>
          )}
          <button className="btn btn-green" style={{ flex: 1, opacity: valid ? 1 : 0.5 }} disabled={!valid} onClick={save}>
            {t('common.save')}
          </button>
        </div>
      </div>
    </Sheet>
  )
}

function TopUpSheet({ goal, onClose, onReached }: { goal: Goal | null; onClose: () => void; onReached: (g: Goal) => void }) {
  const { t } = useApp()
  const [amount, setAmount] = useState('')
  const [inited, setInited] = useState<string | null>(null)

  const key = goal?.id ?? null
  if (key !== inited) {
    setInited(key)
    setAmount('')
  }

  const save = async () => {
    if (!goal) return
    const add = parseFloat(amount) || 0
    if (add <= 0) return
    const next = round2(goal.currentAmount + add)
    const done = next >= goal.targetAmount
    await db.goals.update(goal.id, { currentAmount: next, done })
    onClose()
    if (done && !goal.done) onReached({ ...goal, currentAmount: next, done })
  }

  return (
    <Sheet open={goal !== null} onClose={onClose}>
      {goal && (
        <>
          <h2 style={{ fontSize: 20, fontWeight: 900, marginBottom: 14 }}>
            🎯 {goal.name} — {t('goals.topUp')}
          </h2>
          <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
            {t('goals.topUpAmount')} ({goal.currency === 'USD' ? '$' : '₽'})
            <input className="input" type="number" inputMode="decimal" min="0" style={{ marginTop: 6 }} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </label>
          <button className="btn btn-green" style={{ width: '100%', marginTop: 16, opacity: parseFloat(amount) > 0 ? 1 : 0.5 }} disabled={!(parseFloat(amount) > 0)} onClick={save}>
            {t('common.save')}
          </button>
        </>
      )}
    </Sheet>
  )
}
