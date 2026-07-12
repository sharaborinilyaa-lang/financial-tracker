import { House, List, MoreHorizontal, Plus, ChartPie, WalletCards, PiggyBank, ChartLine } from 'lucide-react'
import { useApp } from '../state/AppContext'
import type { ModuleKey } from '../types'

export type TabKey = 'home' | 'transactions' | 'budget' | 'accounts' | 'goals' | 'reports' | 'more'

export const MODULE_ICONS: Record<ModuleKey, typeof ChartPie> = {
  budget: ChartPie,
  accounts: WalletCards,
  goals: PiggyBank,
  reports: ChartLine,
}

export function TabBar({
  tab,
  onTab,
  onAdd,
}: {
  tab: TabKey
  onTab: (t: TabKey) => void
  onAdd: () => void
}) {
  const { t, settings } = useApp()
  const third = settings.enabledTabs[0] as ModuleKey | undefined
  const ThirdIcon = third ? MODULE_ICONS[third] : null

  const item = (key: TabKey, Icon: typeof House, label: string) => (
    <button key={key} className={tab === key ? 'active' : ''} onClick={() => onTab(key)}>
      <Icon size={22} />
      <span>{label}</span>
    </button>
  )

  return (
    <nav className="tabbar">
      {item('home', House, t('tabs.home'))}
      {item('transactions', List, t('tabs.transactions'))}
      <button className="fab" onClick={onAdd} aria-label={t('common.add')}>
        <Plus size={28} strokeWidth={3} />
      </button>
      {third && ThirdIcon ? item(third, ThirdIcon, t(`tabs.${third}`)) : null}
      {item('more', MoreHorizontal, t('tabs.more'))}
    </nav>
  )
}
