import Dexie, { type Table } from 'dexie'
import type { Account, Budget, Category, Goal, Settings, Transaction } from '../types'
import { defaultSettings, seedCategories } from './seed'

export class WalletDB extends Dexie {
  accounts!: Table<Account, string>
  transactions!: Table<Transaction, string>
  categories!: Table<Category, string>
  budgets!: Table<Budget, string>
  goals!: Table<Goal, string>
  settings!: Table<Settings, string>

  constructor(name = 'wallet-db') {
    super(name)
    this.version(1).stores({
      accounts: 'id, type, currency, archived',
      transactions: 'id, type, date, accountId, toAccountId, categoryId, createdAt',
      categories: 'id, kind, parentId, order',
      budgets: 'id, categoryId',
      goals: 'id, done',
      settings: 'id',
    })
    this.on('populate', (tx) => {
      void tx.table('settings').add(defaultSettings())
      void tx.table('categories').bulkAdd(seedCategories())
    })
  }
}

export const db = new WalletDB()

export const uid = () => crypto.randomUUID()
