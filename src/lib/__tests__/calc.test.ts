import { describe, expect, it } from 'vitest'
import type { Account, Budget, Category, Goal, Transaction } from '../../types'
import * as calcModule from '../calc'
import {
  accountBalance,
  accountsById,
  budgetSpent,
  budgetStatus,
  capitalSeries,
  freeToday,
  goalProgress,
  monthTotals,
  spentByCategoryRUB,
  totalCapitalRUB,
} from '../calc'
import { convert } from '../money'
import { daysInMonth, daysLeftInMonth } from '../dates'

const acc = (id: string, currency: 'RUB' | 'USD', startingBalance = 0): Account => ({
  id,
  name: id,
  type: 'card',
  currency,
  startingBalance,
})

const tx = (p: Partial<Transaction> & Pick<Transaction, 'type' | 'date' | 'accountId' | 'amount'>): Transaction => ({
  id: Math.random().toString(36).slice(2),
  createdAt: 0,
  ...p,
})

describe('convert', () => {
  it('converts USD→RUB and back by manual rate', () => {
    expect(convert(100, 'USD', 'RUB', 90)).toBe(9000)
    expect(convert(9000, 'RUB', 'USD', 90)).toBe(100)
    expect(convert(123.456, 'RUB', 'RUB', 90)).toBe(123.46)
  })
})

describe('accountBalance', () => {
  const a = acc('a', 'RUB', 1000)
  const b = acc('b', 'RUB', 0)

  it('applies income, expense and transfers', () => {
    const txs = [
      tx({ type: 'income', date: '2026-07-01', accountId: 'a', amount: 500 }),
      tx({ type: 'expense', date: '2026-07-02', accountId: 'a', amount: 200 }),
      tx({ type: 'transfer', date: '2026-07-03', accountId: 'a', toAccountId: 'b', amount: 300 }),
    ]
    expect(accountBalance(a, txs)).toBe(1000)
    expect(accountBalance(b, txs)).toBe(300)
  })

  it('uses toAmount for cross-currency transfers', () => {
    const usd = acc('u', 'USD', 0)
    const txs = [
      tx({ type: 'transfer', date: '2026-07-03', accountId: 'a', toAccountId: 'u', amount: 9000, toAmount: 100 }),
    ]
    expect(accountBalance(a, txs)).toBe(-8000)
    expect(accountBalance(usd, txs)).toBe(100)
  })
})

describe('totalCapitalRUB', () => {
  it('converts USD balances by rate', () => {
    const accounts = [acc('a', 'RUB', 1000), acc('u', 'USD', 10)]
    expect(totalCapitalRUB(accounts, [], 90)).toBe(1000 + 900)
  })
})

describe('monthTotals / spentByCategoryRUB', () => {
  const accounts = [acc('a', 'RUB'), acc('u', 'USD')]
  const accs = accountsById(accounts)
  const txs = [
    tx({ type: 'income', date: '2026-07-01', accountId: 'a', amount: 1000 }),
    tx({ type: 'expense', date: '2026-07-02', accountId: 'a', amount: 300, categoryId: 'food' }),
    tx({ type: 'expense', date: '2026-07-05', accountId: 'u', amount: 2, categoryId: 'food' }),
    tx({ type: 'expense', date: '2026-06-30', accountId: 'a', amount: 999, categoryId: 'food' }),
    tx({ type: 'transfer', date: '2026-07-06', accountId: 'a', toAccountId: 'u', amount: 100 }),
  ]

  it('aggregates only the given month, converts USD, ignores transfers', () => {
    const { income, expense } = monthTotals(txs, accs, '2026-07', 90)
    expect(income).toBe(1000)
    expect(expense).toBe(300 + 180)
  })

  it('groups month spending by category in RUB', () => {
    const m = spentByCategoryRUB(txs, accs, '2026-07', 90)
    expect(m.get('food')).toBe(480)
  })
})

describe('budgetSpent', () => {
  const accounts = [acc('a', 'RUB'), acc('u', 'USD')]
  const accs = accountsById(accounts)
  const categories: Category[] = [
    { id: 'food', name: 'Еда', kind: 'expense', icon: '🛒', color: '#fff', order: 0 },
    { id: 'cafe', name: 'Кафе', kind: 'expense', icon: '☕', color: '#fff', parentId: 'food', order: 1 },
  ]
  const budget: Budget = { id: 'b1', categoryId: 'food', monthlyLimit: 1000, currency: 'RUB' }

  it('sums category + child categories, converted to the budget currency', () => {
    const txs = [
      tx({ type: 'expense', date: '2026-07-01', accountId: 'a', amount: 300, categoryId: 'food' }),
      tx({ type: 'expense', date: '2026-07-02', accountId: 'a', amount: 100, categoryId: 'cafe' }),
      tx({ type: 'expense', date: '2026-07-03', accountId: 'u', amount: 1, categoryId: 'food' }),
      tx({ type: 'expense', date: '2026-07-04', accountId: 'a', amount: 500, categoryId: 'other' }),
    ]
    expect(budgetSpent(budget, categories, txs, accs, '2026-07', 90)).toBe(300 + 100 + 90)
  })

  it('supports USD budgets', () => {
    const usdBudget: Budget = { id: 'b2', categoryId: 'food', monthlyLimit: 100, currency: 'USD' }
    const txs = [tx({ type: 'expense', date: '2026-07-01', accountId: 'a', amount: 900, categoryId: 'food' })]
    expect(budgetSpent(usdBudget, categories, txs, accs, '2026-07', 90)).toBe(10)
  })
})

describe('budgetStatus', () => {
  it('ok < 70%, warn ≥ 70%, over ≥ 100%', () => {
    expect(budgetStatus(69, 100)).toBe('ok')
    expect(budgetStatus(70, 100)).toBe('warn')
    expect(budgetStatus(100, 100)).toBe('over')
    expect(budgetStatus(150, 100)).toBe('over')
  })
})

describe('freeToday', () => {
  // июль 2026: 31 день; 12 июля → осталось 20 дней включая сегодня
  it('divides the remaining budget across remaining days', () => {
    const r = freeToday(31000, 11000, 0, '2026-07-12')
    // (31000 − 11000) / 20 = 1000
    expect(r.allowance).toBe(1000)
    expect(r.free).toBe(1000)
    expect(r.status).toBe('ok')
  })

  it('subtracts today spending and warns at ≥70% of the allowance', () => {
    const r = freeToday(31000, 11700, 700, '2026-07-12')
    expect(r.allowance).toBe(1000)
    expect(r.free).toBe(300)
    expect(r.status).toBe('warn')
  })

  it('goes over when today spending exceeds the allowance', () => {
    const r = freeToday(31000, 12200, 1200, '2026-07-12')
    expect(r.free).toBe(-200)
    expect(r.status).toBe('over')
  })

  it('over when the month budget is exhausted', () => {
    const r = freeToday(10000, 12000, 0, '2026-07-12')
    expect(r.status).toBe('over')
  })

  it('none without limits', () => {
    expect(freeToday(0, 100, 0, '2026-07-12').status).toBe('none')
  })
})

describe('goalProgress', () => {
  const goal = (current: number, target: number): Goal => ({
    id: 'g',
    name: 'g',
    targetAmount: target,
    currentAmount: current,
    currency: 'RUB',
  })
  it('caps at 1 and handles zero target', () => {
    expect(goalProgress(goal(50, 200))).toBe(0.25)
    expect(goalProgress(goal(300, 200))).toBe(1)
    expect(goalProgress(goal(10, 0))).toBe(0)
  })
})

describe('capitalSeries', () => {
  it('accumulates day by day and counts cross-currency transfer delta', () => {
    const accounts = [acc('a', 'RUB', 1000), acc('u', 'USD', 0)]
    const txs = [
      tx({ type: 'income', date: '2026-07-02', accountId: 'a', amount: 500 }),
      tx({ type: 'transfer', date: '2026-07-03', accountId: 'a', toAccountId: 'u', amount: 900, toAmount: 10 }),
    ]
    const s = capitalSeries(accounts, txs, 90, '2026-07-01', '2026-07-04')
    expect(s).toHaveLength(4)
    expect(s[0].value).toBe(1000)
    expect(s[1].value).toBe(1500)
    expect(s[2].value).toBe(1500) // 900 ₽ ушло, пришло 10 $ × 90 = 900 ₽
    expect(s[3].value).toBe(1500)
  })
})

describe('frequentExpenses', () => {
  it('groups by category+amount+account, needs 2+ hits, sorts by count', () => {
    const { frequentExpenses } = calcModule
    const txs = [
      tx({ type: 'expense', date: '2026-07-01', accountId: 'a', amount: 300, categoryId: 'cafe' }),
      tx({ type: 'expense', date: '2026-07-02', accountId: 'a', amount: 300, categoryId: 'cafe' }),
      tx({ type: 'expense', date: '2026-07-03', accountId: 'a', amount: 300, categoryId: 'cafe' }),
      tx({ type: 'expense', date: '2026-07-02', accountId: 'a', amount: 52, categoryId: 'metro' }),
      tx({ type: 'expense', date: '2026-07-03', accountId: 'a', amount: 52, categoryId: 'metro' }),
      tx({ type: 'expense', date: '2026-07-04', accountId: 'a', amount: 999, categoryId: 'other' }),
      tx({ type: 'expense', date: '2026-01-01', accountId: 'a', amount: 52, categoryId: 'metro' }),
    ]
    const f = frequentExpenses(txs, '2026-05-01')
    expect(f).toHaveLength(2)
    expect(f[0]).toMatchObject({ categoryId: 'cafe', amount: 300, count: 3 })
    expect(f[1]).toMatchObject({ categoryId: 'metro', amount: 52, count: 2 })
  })
})

describe('dates', () => {
  it('daysInMonth / daysLeftInMonth', () => {
    expect(daysInMonth('2026-02')).toBe(28)
    expect(daysInMonth('2024-02')).toBe(29)
    expect(daysLeftInMonth('2026-07-31')).toBe(1)
    expect(daysLeftInMonth('2026-07-01')).toBe(31)
  })
})
