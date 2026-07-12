import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Category, Settings } from '../types'
import { localeOf, makeT, type TFunc } from '../i18n'

interface AppCtx {
  settings: Settings
  t: TFunc
  locale: string
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  catName: (c: Category | undefined) => string
}

const Ctx = createContext<AppCtx | null>(null)
// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => useContext(Ctx)!

export function AppProvider({ children }: { children: ReactNode }) {
  const settings = useLiveQuery(() => db.settings.get('main'))
  const theme = settings?.theme ?? 'system'

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#0c1117' : '#f3f1ec')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])

  const value = useMemo<AppCtx | null>(() => {
    if (!settings) return null
    const t = makeT(settings.language)
    return {
      settings,
      t,
      locale: localeOf(settings.language),
      updateSettings: async (patch) => {
        await db.settings.update('main', patch)
      },
      catName: (c) => (c ? (c.i18nKey ? t(c.i18nKey) : c.name) : '—'),
    }
  }, [settings])

  if (!value) return <div className="screen" aria-busy="true" />
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
