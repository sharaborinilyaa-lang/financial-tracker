import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Account, Budget, Category, Goal, Transaction } from '../types'

const EMPTY: never[] = []

export const useAccounts = (): Account[] =>
  useLiveQuery(() => db.accounts.toArray(), [], EMPTY as Account[])

export const useTransactions = (): Transaction[] =>
  useLiveQuery(() => db.transactions.toArray(), [], EMPTY as Transaction[])

export const useCategories = (): Category[] =>
  useLiveQuery(() => db.categories.orderBy('order').toArray(), [], EMPTY as Category[])

export const useBudgets = (): Budget[] =>
  useLiveQuery(() => db.budgets.toArray(), [], EMPTY as Budget[])

export const useGoals = (): Goal[] => useLiveQuery(() => db.goals.toArray(), [], EMPTY as Goal[])
