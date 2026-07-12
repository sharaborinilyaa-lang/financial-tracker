import type { Currency, Language } from '../types'
import { localeOf } from '../i18n'

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** Конвертация между RUB и USD по ручному курсу USD→RUB. */
export function convert(amount: number, from: Currency, to: Currency, usdToRub: number): number {
  if (from === to) return round2(amount)
  return from === 'USD' ? round2(amount * usdToRub) : round2(amount / usdToRub)
}

export const toRUB = (amount: number, from: Currency, usdToRub: number) =>
  convert(amount, from, 'RUB', usdToRub)

export function fmtNumber(n: number, lang: Language, maxFrac = 2): string {
  return new Intl.NumberFormat(localeOf(lang), { maximumFractionDigits: maxFrac }).format(n)
}

export function fmtMoney(
  amount: number,
  currency: Currency,
  lang: Language,
  opts?: { sign?: boolean },
): string {
  const abs = fmtNumber(Math.abs(amount), lang)
  const core = currency === 'USD' ? `$${abs}` : `${abs} ₽`
  if (opts?.sign) return amount < 0 ? `−${core}` : `+${core}`
  return amount < 0 ? `−${core}` : core
}
