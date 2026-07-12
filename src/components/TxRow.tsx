import { useRef, useState } from 'react'
import { ArrowLeftRight, Trash2 } from 'lucide-react'
import type { Account, Category, Transaction } from '../types'
import { useApp } from '../state/AppContext'
import { fmtMoney } from '../lib/money'

export const ACCOUNT_TYPE_ICON: Record<Account['type'], string> = {
  cash: '💵',
  card: '💳',
  bank: '🏦',
  savings: '🐖',
  investment: '📈',
}

export function TxRow({
  tx,
  accounts,
  categories,
  onClick,
  onDelete,
}: {
  tx: Transaction
  accounts: Map<string, Account>
  categories: Map<string, Category>
  onClick: () => void
  onDelete?: () => void
}) {
  const { t, catName, settings } = useApp()
  const [dx, setDx] = useState(0)
  const start = useRef<{ x: number; y: number } | null>(null)

  const acc = accounts.get(tx.accountId)
  const cur = acc?.currency ?? 'RUB'
  const cat = tx.categoryId ? categories.get(tx.categoryId) : undefined

  let icon = <span>{cat?.icon ?? '📦'}</span>
  let bg = cat?.color ?? 'var(--chip)'
  let title = catName(cat)
  let amountNode
  if (tx.type === 'transfer') {
    const to = tx.toAccountId ? accounts.get(tx.toAccountId) : undefined
    icon = <ArrowLeftRight size={20} />
    bg = 'var(--chip)'
    title = `${acc?.name ?? '?'} → ${to?.name ?? '?'}`
    amountNode = <span style={{ fontWeight: 800 }}>{fmtMoney(tx.amount, cur, settings.language)}</span>
  } else if (tx.type === 'income') {
    amountNode = (
      <span className="amount-pos" style={{ fontWeight: 800 }}>
        {fmtMoney(tx.amount, cur, settings.language, { sign: true })}
      </span>
    )
  } else {
    amountNode = (
      <span className="amount-neg" style={{ fontWeight: 800 }}>
        {fmtMoney(-tx.amount, cur, settings.language, { sign: true })}
      </span>
    )
  }

  const time = new Date(tx.createdAt).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  })
  const sub = [tx.note, time].filter(Boolean).join(' · ')

  const row = (
    <button
      className="tx-row"
      onClick={() => (dx < -20 ? setDx(0) : onClick())}
      style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: 'transform .15s ease' }}
      onTouchStart={(e) => {
        start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
      }}
      onTouchMove={(e) => {
        if (!start.current || !onDelete) return
        const ddx = e.touches[0].clientX - start.current.x
        const ddy = Math.abs(e.touches[0].clientY - start.current.y)
        if (ddy < 30 && ddx < 0) setDx(Math.max(ddx, -72))
      }}
      onTouchEnd={() => {
        setDx((d) => (d < -50 ? -72 : 0))
        start.current = null
      }}
    >
      <div className="tx-ico" style={{ background: bg }}>
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>{title}</div>
        {sub && (
          <div style={{ color: 'var(--muted)', fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {sub}
          </div>
        )}
      </div>
      {amountNode}
    </button>
  )

  if (!onDelete) return row
  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 14 }}>
      {dx < -30 && (
        <button
          aria-label={t('common.delete')}
          onClick={onDelete}
          style={{
            position: 'absolute',
            right: 0,
            top: 0,
            bottom: 0,
            width: 64,
            border: 'none',
            background: 'var(--pink)',
            color: '#fff',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <Trash2 size={20} />
        </button>
      )}
      {row}
    </div>
  )
}
