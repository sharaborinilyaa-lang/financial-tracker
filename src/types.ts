export type Currency = 'RUB' | 'USD'
export type AccountType = 'cash' | 'card' | 'bank' | 'savings' | 'investment'
export type TxType = 'expense' | 'income' | 'transfer'
export type CategoryKind = 'expense' | 'income'
export type Theme = 'light' | 'dark' | 'system'
export type Language = 'ru' | 'en'

export interface Account {
  id: string
  name: string
  type: AccountType
  currency: Currency
  startingBalance: number
  icon?: string
  color?: string
  archived?: boolean
}

export interface Transaction {
  id: string
  type: TxType
  date: string // YYYY-MM-DD
  accountId: string // источник (для transfer — списание)
  toAccountId?: string // для transfer — зачисление
  toAmount?: number // для кросс-валютного перевода — сумма зачисления
  categoryId?: string // для expense/income
  amount: number // в валюте счёта-источника
  note?: string
  createdAt: number
}

export interface Category {
  id: string
  name: string
  i18nKey?: string // у дефолтных категорий: имя берётся из словаря, пока пользователь не переименовал
  kind: CategoryKind
  icon: string
  color: string
  parentId?: string
  order: number
}

export interface Budget {
  id: string
  categoryId: string
  monthlyLimit: number
  currency: Currency
}

export interface Goal {
  id: string
  name: string
  targetAmount: number
  currentAmount: number
  currency: Currency
  deadline?: string
  done?: boolean
}

export type ModuleKey = 'budget' | 'accounts' | 'goals' | 'reports'

export interface Settings {
  id: string
  exchangeRate: number // USD→RUB, вручную
  theme: Theme
  language: Language
  userName: string
  enabledTabs: ModuleKey[]
  lastBackupAt?: number
  onboarded: boolean
}
