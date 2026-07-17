import { useState } from 'react'
import { AppProvider, useApp } from './state/AppContext'
import { TabBar, type TabKey } from './components/TabBar'
import type { Transaction, TxType } from './types'
import { Dashboard } from './screens/Dashboard'
import { Transactions } from './screens/Transactions'
import { Accounts } from './screens/Accounts'
import { Budgets } from './screens/Budgets'
import { Goals } from './screens/Goals'
import { Reports } from './screens/Reports'
import { SettingsScreen } from './screens/Settings'
import { Categories } from './screens/Categories'
import { More } from './screens/More'
import { Onboarding } from './screens/Onboarding'
import { QuickAdd } from './screens/QuickAdd'

type Screen = TabKey | 'settings' | 'categories'

function Shell() {
  const { t, settings } = useApp()
  const [screen, setScreen] = useState<Screen>('home')
  const [qa, setQa] = useState<{ open: boolean; edit?: Transaction | null; presetType?: TxType }>({ open: false })
  const [accNewSignal, setAccNewSignal] = useState(0)

  if (!settings.onboarded) return <Onboarding />

  const openTx = (tx: Transaction) => setQa({ open: true, edit: tx })
  const openAdd = (presetType?: TxType) => setQa({ open: true, presetType })
  const openNewAccount = () => {
    setScreen('accounts')
    setAccNewSignal((s) => s + 1)
  }

  const tabForBar: TabKey = screen === 'settings' || screen === 'categories' ? 'more' : screen

  return (
    <>
      {(screen === 'settings' || screen === 'categories') && (
        <button
          className="chip"
          onClick={() => setScreen('more')}
          style={{ position: 'fixed', top: 'max(10px, env(safe-area-inset-top))', right: 16, zIndex: 30, cursor: 'pointer', boxShadow: 'var(--shadow)' }}
        >
          ✕ {t('common.back')}
        </button>
      )}

      {screen === 'home' && (
        <Dashboard
          goTab={setScreen}
          onOpenTx={openTx}
          onOpenSettings={() => setScreen('settings')}
          onAdd={() => openAdd()}
          onAddAccount={openNewAccount}
        />
      )}
      {screen === 'transactions' && <Transactions onOpenTx={openTx} onAdd={() => openAdd()} />}
      {screen === 'accounts' && <Accounts onTransfer={() => openAdd('transfer')} openNewSignal={accNewSignal} />}
      {screen === 'budget' && <Budgets />}
      {screen === 'goals' && <Goals />}
      {screen === 'reports' && <Reports />}
      {screen === 'more' && <More onNavigate={setScreen} />}
      {screen === 'settings' && <SettingsScreen onOpenCategories={() => setScreen('categories')} />}
      {screen === 'categories' && <Categories />}

      <TabBar tab={tabForBar} onTab={setScreen} onAdd={() => openAdd()} />
      <QuickAdd open={qa.open} edit={qa.edit} presetType={qa.presetType} onClose={() => setQa({ open: false })} />
    </>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}
