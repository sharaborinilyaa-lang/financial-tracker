import type { Account, Budget, Category, Currency, Goal, Transaction } from '../types'
import { convert, round2, toRUB } from './money'
import { daysLeftInMonth, monthOf } from './dates'

/** Баланс счёта = старт + доходы − расходы + входящие переводы − исходящие. */
export function accountBalance(account: Account, txs: Transaction[]): number {
  let b = account.startingBalance
  for (const t of txs) {
    if (t.type === 'expense' && t.accountId === account.id) b -= t.amount
    else if (t.type === 'income' && t.accountId === account.id) b += t.amount
    else if (t.type === 'transfer') {
      if (t.accountId === account.id) b -= t.amount
      if (t.toAccountId === account.id) b += t.toAmount ?? t.amount
    }
  }
  return round2(b)
}

/** Общий капитал в рублях (USD конвертируется по курсу). */
export function totalCapitalRUB(accounts: Account[], txs: Transaction[], usdToRub: number): number {
  let sum = 0
  for (const a of accounts) sum += toRUB(accountBalance(a, txs), a.currency, usdToRub)
  return round2(sum)
}

export type AccountsById = Map<string, Account>
export const accountsById = (accounts: Account[]): AccountsById =>
  new Map(accounts.map((a) => [a.id, a]))

const txRUB = (t: Transaction, accs: AccountsById, rate: number) => {
  const cur: Currency = accs.get(t.accountId)?.currency ?? 'RUB'
  return toRUB(t.amount, cur, rate)
}

/** Доход и расход за месяц 'YYYY-MM' в рублях (переводы не считаются). */
export function monthTotals(
  txs: Transaction[],
  accs: AccountsById,
  month: string,
  usdToRub: number,
): { income: number; expense: number } {
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (monthOf(t.date) !== month) continue
    if (t.type === 'income') income += txRUB(t, accs, usdToRub)
    else if (t.type === 'expense') expense += txRUB(t, accs, usdToRub)
  }
  return { income: round2(income), expense: round2(expense) }
}

/** Расходы месяца по категориям, в рублях. */
export function spentByCategoryRUB(
  txs: Transaction[],
  accs: AccountsById,
  month: string,
  usdToRub: number,
): Map<string, number> {
  const map = new Map<string, number>()
  for (const t of txs) {
    if (t.type !== 'expense' || monthOf(t.date) !== month || !t.categoryId) continue
    map.set(t.categoryId, round2((map.get(t.categoryId) ?? 0) + txRUB(t, accs, usdToRub)))
  }
  return map
}

/** Потрачено по бюджету за месяц — в валюте лимита; подстатьи включаются в родителя. */
export function budgetSpent(
  budget: Budget,
  categories: Category[],
  txs: Transaction[],
  accs: AccountsById,
  month: string,
  usdToRub: number,
): number {
  const ids = new Set<string>([budget.categoryId])
  for (const c of categories) if (c.parentId === budget.categoryId) ids.add(c.id)
  let sum = 0
  for (const t of txs) {
    if (t.type !== 'expense' || monthOf(t.date) !== month) continue
    if (!t.categoryId || !ids.has(t.categoryId)) continue
    const cur: Currency = accs.get(t.accountId)?.currency ?? 'RUB'
    sum += convert(t.amount, cur, budget.currency, usdToRub)
  }
  return round2(sum)
}

export type BudgetStatus = 'ok' | 'warn' | 'over'

export function budgetStatus(spent: number, limit: number): BudgetStatus {
  if (limit <= 0) return 'ok'
  const r = spent / limit
  if (r >= 1) return 'over'
  if (r >= 0.7) return 'warn'
  return 'ok'
}

export interface FreeToday {
  /** свободно на сегодня (может быть отрицательным при переборе) */
  free: number
  /** дневная норма на сегодня до сегодняшних трат */
  allowance: number
  status: BudgetStatus | 'none'
}

/**
 * «Свободно на сегодня»: (сумма лимитов − потраченное до сегодня) / оставшиеся дни
 * минус сегодняшние траты. Всё в рублях.
 */
export function freeToday(
  totalLimitRUB: number,
  spentMonthRUB: number,
  spentTodayRUB: number,
  date: string,
): FreeToday {
  if (totalLimitRUB <= 0) return { free: 0, allowance: 0, status: 'none' }
  const daysLeft = daysLeftInMonth(date)
  const spentBeforeToday = spentMonthRUB - spentTodayRUB
  const allowance = round2(Math.max(0, (totalLimitRUB - spentBeforeToday) / daysLeft))
  const free = round2(allowance - spentTodayRUB)
  let status: BudgetStatus = 'ok'
  if (free <= 0 || spentMonthRUB >= totalLimitRUB) status = 'over'
  else if (allowance > 0 && spentTodayRUB >= 0.7 * allowance) status = 'warn'
  return { free, allowance, status }
}

/** Прогресс цели 0..1 */
export const goalProgress = (goal: Goal) =>
  goal.targetAmount <= 0 ? 0 : Math.min(1, goal.currentAmount / goal.targetAmount)

/** Ряд «капитал по дням» за период, в рублях. */
export function capitalSeries(
  accounts: Account[],
  txs: Transaction[],
  usdToRub: number,
  fromDate: string,
  toDate: string,
): Array<{ date: string; value: number }> {
  let base = 0
  for (const a of accounts) base += toRUB(a.startingBalance, a.currency, usdToRub)

  const accs = accountsById(accounts)
  const deltaRUB = (t: Transaction): number => {
    if (t.type === 'income') return txRUB(t, accs, usdToRub)
    if (t.type === 'expense') return -txRUB(t, accs, usdToRub)
    // transfer: капитал меняется только при кросс-валютном переводе
    const fromCur = accs.get(t.accountId)?.currency ?? 'RUB'
    const toCur = accs.get(t.toAccountId ?? '')?.currency ?? fromCur
    return toRUB(t.toAmount ?? t.amount, toCur, usdToRub) - toRUB(t.amount, fromCur, usdToRub)
  }

  const byDay = new Map<string, number>()
  for (const t of txs) {
    if (t.date <= fromDate) base += deltaRUB(t)
    else if (t.date <= toDate) byDay.set(t.date, (byDay.get(t.date) ?? 0) + deltaRUB(t))
  }

  const series: Array<{ date: string; value: number }> = []
  let value = base
  const cur = new Date(fromDate)
  const end = new Date(toDate)
  while (cur <= end) {
    const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`
    value += byDay.get(key) ?? 0
    series.push({ date: key, value: round2(value) })
    cur.setDate(cur.getDate() + 1)
  }
  return series
}

export interface FrequentExpense {
  categoryId: string
  accountId: string
  amount: number
  count: number
  lastDate: string
}

/** Частые операции: одинаковые (категория + сумма + счёт) расходы за период, минимум 2 раза. */
export function frequentExpenses(
  txs: Transaction[],
  sinceDate: string,
  limit = 4,
): FrequentExpense[] {
  const map = new Map<string, FrequentExpense>()
  for (const t of txs) {
    if (t.type !== 'expense' || !t.categoryId || t.date < sinceDate) continue
    const key = `${t.categoryId}|${t.amount}|${t.accountId}`
    const cur = map.get(key)
    if (cur) {
      cur.count += 1
      if (t.date > cur.lastDate) cur.lastDate = t.date
    } else {
      map.set(key, { categoryId: t.categoryId, accountId: t.accountId, amount: t.amount, count: 1, lastDate: t.date })
    }
  }
  return [...map.values()]
    .filter((f) => f.count >= 2)
    .sort((a, b) => b.count - a.count || (a.lastDate < b.lastDate ? 1 : -1))
    .slice(0, limit)
}

export function pctChange(from: number, to: number): number | null {
  if (from === 0) return null
  return round2(((to - from) / Math.abs(from)) * 100)
}
