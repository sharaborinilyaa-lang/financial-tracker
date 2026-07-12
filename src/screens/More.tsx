import { ChevronRight, Settings as SettingsIcon, Shapes } from 'lucide-react'
import { useApp } from '../state/AppContext'
import { MODULE_ICONS, type TabKey } from '../components/TabBar'
import type { ModuleKey } from '../types'

export function More({ onNavigate }: { onNavigate: (s: TabKey | 'settings' | 'categories') => void }) {
  const { t, settings } = useApp()

  const item = (key: string, label: string, Icon: typeof SettingsIcon, onClick: () => void) => (
    <button key={key} className="tx-row" onClick={onClick} style={{ minHeight: 56 }}>
      <div className="tx-ico" style={{ background: 'var(--chip)' }}>
        <Icon size={20} />
      </div>
      <span style={{ fontWeight: 800, fontSize: 16, flex: 1 }}>{label}</span>
      <ChevronRight size={20} color="var(--muted)" />
    </button>
  )

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h1 style={{ fontSize: 24, fontWeight: 900 }}>{t('tabs.more')}</h1>
      <div className="card" style={{ padding: '6px 10px' }}>
        {settings.enabledTabs.map((m: ModuleKey) => item(m, t(`tabs.${m}`), MODULE_ICONS[m], () => onNavigate(m)))}
        {item('categories', t('cats.title'), Shapes, () => onNavigate('categories'))}
        {item('settings', t('settings.title'), SettingsIcon, () => onNavigate('settings'))}
      </div>
      <div style={{ color: 'var(--muted)', fontWeight: 700, fontSize: 12.5, textAlign: 'center' }}>
        🔒 {t('settings.privacy')}
      </div>
    </div>
  )
}
