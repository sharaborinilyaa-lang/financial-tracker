import { Delete } from 'lucide-react'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'] as const

export function Keypad({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const press = (k: string) => {
    if (k === '⌫') return onChange(value.slice(0, -1))
    if (k === ',') {
      if (!value.includes('.')) onChange((value || '0') + '.')
      return
    }
    const [int, frac] = value.split('.')
    if (frac !== undefined && frac.length >= 2) return
    if (frac === undefined && int.length >= 9) return
    if (value === '0') onChange(k === '0' ? value : k)
    else onChange(value + k)
  }
  return (
    <div className="keypad">
      {KEYS.map((k) => (
        <button key={k} type="button" onClick={() => press(k)} aria-label={k === '⌫' ? 'backspace' : k}>
          {k === '⌫' ? <Delete size={22} style={{ margin: '0 auto' }} /> : k}
        </button>
      ))}
    </div>
  )
}

export function keypadValueToNumber(v: string): number {
  const n = parseFloat(v)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}
