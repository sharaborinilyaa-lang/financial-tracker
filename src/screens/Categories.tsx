import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Plus } from 'lucide-react'
import { db, uid } from '../db/db'
import { useApp } from '../state/AppContext'
import { useCategories, useTransactions } from '../state/hooks'
import type { Category, CategoryKind } from '../types'
import { Sheet } from '../components/Sheet'

const COLORS = ['#FFE3B3', '#BFE4FF', '#E3D9FF', '#FFD9E0', '#C9F2D9', '#FFF3B3', '#FFD9C9', '#C9E9EE', '#F3D1F2', '#E4E2DC']

export function Categories() {
  const { t, catName } = useApp()
  const categories = useCategories()
  const txs = useTransactions()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [editing, setEditing] = useState<Category | 'new' | null>(null)

  const ofKind = useMemo(() => categories.filter((c) => c.kind === kind), [categories, kind])
  const tops = ofKind.filter((c) => !c.parentId)
  const childrenOf = (id: string) => ofKind.filter((c) => c.parentId === id)

  const move = async (c: Category, dir: -1 | 1) => {
    const list = c.parentId ? childrenOf(c.parentId) : tops
    const i = list.findIndex((x) => x.id === c.id)
    const j = i + dir
    if (j < 0 || j >= list.length) return
    await db.transaction('rw', db.categories, async () => {
      await db.categories.update(list[i].id, { order: list[j].order })
      await db.categories.update(list[j].id, { order: list[i].order })
    })
  }

  const row = (c: Category, depth: number) => (
    <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 4, paddingLeft: depth * 28 }}>
      <button className="tx-row" style={{ flex: 1 }} onClick={() => setEditing(c)}>
        <div className="tx-ico" style={{ background: c.color, width: 40, height: 40, fontSize: 18 }}>{c.icon}</div>
        <span style={{ fontWeight: 800, flex: 1 }}>{catName(c)}</span>
      </button>
      <button className="chip" style={{ minHeight: 36, padding: '4px 8px', cursor: 'pointer' }} onClick={() => move(c, -1)} aria-label="up">
        <ArrowUp size={15} />
      </button>
      <button className="chip" style={{ minHeight: 36, padding: '4px 8px', cursor: 'pointer' }} onClick={() => move(c, 1)} aria-label="down">
        <ArrowDown size={15} />
      </button>
    </div>
  )

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ fontSize: 24, fontWeight: 900 }}>{t('cats.title')}</h1>
        <button className="btn btn-ghost" style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 6 }} onClick={() => setEditing('new')}>
          <Plus size={18} /> {t('cats.add')}
        </button>
      </div>

      <div className="seg">
        <button className={kind === 'expense' ? 'active exp' : ''} onClick={() => setKind('expense')}>
          {t('qa.expense')}
        </button>
        <button className={kind === 'income' ? 'active inc' : ''} onClick={() => setKind('income')}>
          {t('qa.income')}
        </button>
      </div>

      <div className="card" style={{ padding: '6px 10px' }}>
        {tops.map((c) => [row(c, 0), ...childrenOf(c.id).map((ch) => row(ch, 1))])}
      </div>

      <CategorySheet editing={editing} kind={kind} tops={tops} usedIds={new Set(txs.map((x) => x.categoryId).filter(Boolean) as string[])} onClose={() => setEditing(null)} />
    </div>
  )
}

function CategorySheet({
  editing,
  kind,
  tops,
  usedIds,
  onClose,
}: {
  editing: Category | 'new' | null
  kind: CategoryKind
  tops: Category[]
  usedIds: Set<string>
  onClose: () => void
}) {
  const { t, catName } = useApp()
  const categories = useCategories()
  const isNew = editing === 'new'
  const cat = isNew || !editing ? null : editing

  const [name, setName] = useState('')
  const [icon, setIcon] = useState('🛒')
  const [color, setColor] = useState(COLORS[0])
  const [parentId, setParentId] = useState('')
  const [inited, setInited] = useState<string | null>(null)

  const key = editing === null ? null : isNew ? 'new' : cat!.id
  if (key !== inited) {
    setInited(key)
    setName(cat ? catName(cat) : '')
    setIcon(cat?.icon ?? '🛒')
    setColor(cat?.color ?? COLORS[0])
    setParentId(cat?.parentId ?? '')
  }

  const hasChildren = cat ? categories.some((c) => c.parentId === cat.id) : false
  const inUse = cat ? usedIds.has(cat.id) : false

  const save = async () => {
    if (!name.trim()) return
    const maxOrder = Math.max(0, ...categories.filter((c) => c.kind === kind).map((c) => c.order))
    const next: Category = {
      id: cat?.id ?? uid(),
      name: name.trim(),
      // если пользователь переименовал дефолтную категорию — отвязываем от словаря
      i18nKey: cat && cat.i18nKey && name.trim() === catName(cat) ? cat.i18nKey : undefined,
      kind,
      icon: icon.trim() || '📦',
      color,
      parentId: parentId || undefined,
      order: cat?.order ?? maxOrder + 1,
    }
    await db.categories.put(next)
    onClose()
  }

  const remove = async () => {
    if (!cat || inUse || hasChildren) return
    if (!window.confirm(t('common.confirmDelete'))) return
    await db.categories.delete(cat.id)
    await db.budgets.where('categoryId').equals(cat.id).delete()
    onClose()
  }

  return (
    <Sheet open={editing !== null} onClose={onClose}>
      <h2 style={{ fontSize: 20, fontWeight: 900, marginBottom: 14 }}>{isNew ? t('cats.add') : t('cats.edit')}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input className="input" placeholder={t('common.name')} value={name} onChange={(e) => setName(e.target.value)} />
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input className="input" style={{ width: 90, textAlign: 'center', fontSize: 22 }} maxLength={4} value={icon} onChange={(e) => setIcon(e.target.value)} aria-label={t('cats.icon')} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                aria-label={c}
                style={{ width: 30, height: 30, borderRadius: '50%', background: c, border: color === c ? '3px solid var(--green-strong)' : '3px solid transparent', cursor: 'pointer' }}
              />
            ))}
          </div>
        </div>
        {!hasChildren && (
          <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted)' }}>
            {t('cats.parent')}
            <select className="input" style={{ marginTop: 6 }} value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">{t('cats.noParent')}</option>
              {tops
                .filter((p) => p.id !== cat?.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.icon} {catName(p)}
                  </option>
                ))}
            </select>
          </label>
        )}
        {cat && (inUse || hasChildren) && (
          <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 700 }}>{t('cats.inUse')}</div>
        )}
        <div style={{ display: 'flex', gap: 10 }}>
          {cat && !inUse && !hasChildren && (
            <button className="btn btn-danger-outline" onClick={remove}>
              {t('common.delete')}
            </button>
          )}
          <button className="btn btn-green" style={{ flex: 1, opacity: name.trim() ? 1 : 0.5 }} disabled={!name.trim()} onClick={save}>
            {t('common.save')}
          </button>
        </div>
      </div>
    </Sheet>
  )
}
