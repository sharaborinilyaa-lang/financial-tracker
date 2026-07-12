import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { WalletDB, uid } from '../../db/db'
import { collectBackup, restoreBackup, validateBackup, clearAllData, backupReminderDue } from '../backup'
import type { Transaction } from '../../types'

function freshDB() {
  return new WalletDB(`test-${uid()}`)
}

const sampleTx = (): Transaction => ({
  id: uid(),
  type: 'expense',
  date: '2026-07-10',
  accountId: 'a1',
  categoryId: 'seed-exp-groceries',
  amount: 640,
  createdAt: Date.now(),
})

describe('backup round-trip', () => {
  it('export → clear → import restores everything', async () => {
    const db1 = freshDB()
    await db1.open()
    await db1.accounts.add({ id: 'a1', name: 'Карта', type: 'card', currency: 'RUB', startingBalance: 1000 })
    await db1.transactions.add(sampleTx())
    await db1.budgets.add({ id: 'b1', categoryId: 'seed-exp-groceries', monthlyLimit: 20000, currency: 'RUB' })
    await db1.goals.add({ id: 'g1', name: 'Отпуск', targetAmount: 100000, currentAmount: 5000, currency: 'RUB' })

    const backup = await collectBackup(db1)
    expect(backup.schemaVersion).toBe(1)
    expect(backup.data.categories.length).toBeGreaterThan(0) // сид категорий

    await clearAllData(db1)
    expect(await db1.accounts.count()).toBe(0)
    expect(await db1.transactions.count()).toBe(0)
    // после очистки дефолты на месте
    expect(await db1.categories.count()).toBeGreaterThan(0)
    expect(await db1.settings.get('main')).toBeTruthy()

    await restoreBackup(backup, db1)
    expect(await db1.accounts.count()).toBe(1)
    expect(await db1.transactions.count()).toBe(1)
    expect(await db1.budgets.count()).toBe(1)
    expect(await db1.goals.count()).toBe(1)
    const acc = await db1.accounts.get('a1')
    expect(acc?.startingBalance).toBe(1000)
    const restored = await collectBackup(db1)
    expect(restored.data).toEqual(backup.data)
  })

  it('validateBackup rejects garbage', () => {
    expect(() => validateBackup(null)).toThrow()
    expect(() => validateBackup({})).toThrow()
    expect(() => validateBackup({ app: 'wallet', schemaVersion: 99, data: {} })).toThrow()
    expect(() =>
      validateBackup({ app: 'wallet', schemaVersion: 1, data: { accounts: [], transactions: [] } }),
    ).toThrow()
  })

  it('serialized JSON survives the round-trip', async () => {
    const db1 = freshDB()
    await db1.open()
    await db1.accounts.add({ id: 'a1', name: 'Кэш', type: 'cash', currency: 'USD', startingBalance: 50 })
    const json = JSON.stringify(await collectBackup(db1))
    const parsed = validateBackup(JSON.parse(json))
    const db2 = freshDB()
    await db2.open()
    await restoreBackup(parsed, db2)
    expect((await db2.accounts.get('a1'))?.currency).toBe('USD')
  })
})

describe('backupReminderDue', () => {
  it('due only with data and stale/missing backup', () => {
    expect(backupReminderDue(undefined, false)).toBe(false)
    expect(backupReminderDue(undefined, true)).toBe(true)
    expect(backupReminderDue(Date.now(), true)).toBe(false)
    expect(backupReminderDue(Date.now() - 30 * 24 * 3600 * 1000, true)).toBe(true)
  })
})
