import type { Category, Settings } from '../types'

export function defaultSettings(): Settings {
  return {
    id: 'main',
    exchangeRate: 90,
    theme: 'system',
    language: 'ru',
    userName: 'Илья',
    enabledTabs: ['accounts', 'budget', 'goals', 'reports'],
    onboarded: false,
  }
}

// Дефолтные категории. name — запасное значение (ru), отображение идёт через i18nKey,
// пока пользователь не переименует категорию.
export function seedCategories(): Category[] {
  const expense: Array<[string, string, string, string]> = [
    ['groceries', 'Продукты', '🛒', '#FFE3B3'],
    ['transport', 'Транспорт', '🚌', '#BFE4FF'],
    ['housing', 'Жильё', '🏠', '#E3D9FF'],
    ['cafe', 'Кафе', '🥯', '#FFD9E0'],
    ['entertainment', 'Развлечения', '🎬', '#FFF3B3'],
    ['health', 'Здоровье', '💊', '#C9F2D9'],
    ['clothes', 'Одежда', '👗', '#FFD9C9'],
    ['subscriptions', 'Подписки', '📺', '#C9E9EE'],
    ['gifts', 'Подарки', '🎁', '#F3D1F2'],
    ['other', 'Другое', '📦', '#E4E2DC'],
  ]
  const income: Array<[string, string, string, string]> = [
    ['salary', 'Зарплата', '💼', '#C9F2D9'],
    ['freelance', 'Подработка', '💻', '#BFE4FF'],
    ['interest', 'Проценты', '🏦', '#FFE3B3'],
    ['giftsIn', 'Подарки', '🎁', '#F3D1F2'],
    ['otherIn', 'Другое', '📦', '#E4E2DC'],
  ]
  const cats: Category[] = []
  expense.forEach(([key, name, icon, color], i) =>
    cats.push({ id: `seed-exp-${key}`, name, i18nKey: `cat.${key}`, kind: 'expense', icon, color, order: i }),
  )
  income.forEach(([key, name, icon, color], i) =>
    cats.push({ id: `seed-inc-${key}`, name, i18nKey: `cat.${key}`, kind: 'income', icon, color, order: i }),
  )
  return cats
}
