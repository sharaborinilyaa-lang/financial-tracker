import type { Language } from '../types'
import { ru } from './ru'
import { en } from './en'

const dicts: Record<Language, Record<string, string>> = { ru, en }

export function makeT(lang: Language) {
  const dict = dicts[lang] ?? ru
  return (key: string, params?: Record<string, string | number>) => {
    let s = dict[key] ?? ru[key] ?? key
    if (params) {
      for (const [k, v] of Object.entries(params)) s = s.replace(`{${k}}`, String(v))
    }
    return s
  }
}

export type TFunc = ReturnType<typeof makeT>

export const localeOf = (lang: Language) => (lang === 'ru' ? 'ru-RU' : 'en-US')
