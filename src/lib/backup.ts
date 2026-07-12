import type { WalletDB } from '../db/db'
import { db } from '../db/db'
import { defaultSettings, seedCategories } from '../db/seed'
import type { Account, Budget, Category, Goal, Settings, Transaction } from '../types'
import { todayStr } from './dates'

export const SCHEMA_VERSION = 1

export interface BackupFile {
  app: 'wallet'
  schemaVersion: number
  exportedAt: string
  data: {
    accounts: Account[]
    transactions: Transaction[]
    categories: Category[]
    budgets: Budget[]
    goals: Goal[]
    settings: Settings[]
  }
}

export async function collectBackup(database: WalletDB = db): Promise<BackupFile> {
  const [accounts, transactions, categories, budgets, goals, settings] = await Promise.all([
    database.accounts.toArray(),
    database.transactions.toArray(),
    database.categories.toArray(),
    database.budgets.toArray(),
    database.goals.toArray(),
    database.settings.toArray(),
  ])
  return {
    app: 'wallet',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: { accounts, transactions, categories, budgets, goals, settings },
  }
}

export function validateBackup(obj: unknown): BackupFile {
  const b = obj as BackupFile
  if (!b || typeof b !== 'object') throw new Error('not an object')
  if (b.app !== 'wallet') throw new Error('not a wallet backup')
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION)
    throw new Error(`unsupported schema version: ${b.schemaVersion}`)
  const d = b.data
  if (!d || typeof d !== 'object') throw new Error('missing data')
  for (const key of ['accounts', 'transactions', 'categories', 'budgets', 'goals', 'settings'] as const) {
    if (!Array.isArray(d[key])) throw new Error(`missing table: ${key}`)
    for (const row of d[key]) {
      if (!row || typeof row !== 'object' || typeof (row as { id?: unknown }).id !== 'string')
        throw new Error(`bad row in ${key}`)
    }
  }
  return b
}

/** Полная замена всех данных содержимым бэкапа (атомарно). */
export async function restoreBackup(backup: BackupFile, database: WalletDB = db): Promise<void> {
  const { accounts, transactions, categories, budgets, goals, settings } = backup.data
  await database.transaction(
    'rw',
    [database.accounts, database.transactions, database.categories, database.budgets, database.goals, database.settings],
    async () => {
      await Promise.all([
        database.accounts.clear(),
        database.transactions.clear(),
        database.categories.clear(),
        database.budgets.clear(),
        database.goals.clear(),
        database.settings.clear(),
      ])
      await Promise.all([
        database.accounts.bulkAdd(accounts),
        database.transactions.bulkAdd(transactions),
        database.categories.bulkAdd(categories),
        database.budgets.bulkAdd(budgets),
        database.goals.bulkAdd(goals),
        database.settings.bulkAdd(settings.length ? settings : [defaultSettings()]),
      ])
    },
  )
}

/** «Очистить все данные»: пустые таблицы + дефолтные настройки и категории. */
export async function clearAllData(database: WalletDB = db): Promise<void> {
  await database.transaction(
    'rw',
    [database.accounts, database.transactions, database.categories, database.budgets, database.goals, database.settings],
    async () => {
      await Promise.all([
        database.accounts.clear(),
        database.transactions.clear(),
        database.categories.clear(),
        database.budgets.clear(),
        database.goals.clear(),
        database.settings.clear(),
      ])
      await database.settings.add(defaultSettings())
      await database.categories.bulkAdd(seedCategories())
    },
  )
}

/** Экспорт в файл: системный share, если доступен, иначе скачивание. */
export async function exportBackupToFile(): Promise<void> {
  const backup = await collectBackup()
  const json = JSON.stringify(backup, null, 2)
  const fileName = `koshelek-backup-${todayStr()}.json`
  const file = new File([json], fileName, { type: 'application/json' })

  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean
    share?: (data: { files: File[] }) => Promise<void>
  }
  let shared = false
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share!({ files: [file] })
      shared = true
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return // пользователь передумал — не считаем бэкапом
      shared = false
    }
  }
  if (!shared) {
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    URL.revokeObjectURL(url)
  }
  await db.settings.update('main', { lastBackupAt: Date.now() })
}

export async function importBackupFromFile(file: File): Promise<void> {
  const text = await file.text()
  const backup = validateBackup(JSON.parse(text))
  await restoreBackup(backup)
}

export const BACKUP_REMINDER_DAYS = 14

export function backupReminderDue(lastBackupAt: number | undefined, hasData: boolean): boolean {
  if (!hasData) return false
  const threshold = Date.now() - BACKUP_REMINDER_DAYS * 24 * 60 * 60 * 1000
  return (lastBackupAt ?? 0) < threshold
}
