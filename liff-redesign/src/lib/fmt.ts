import { DAY, startOfDay, today } from './data'

const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
const TH_DOW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.']

export const n = (v: number) => v.toLocaleString('en-US')
export const pct = (v: number | null) => (v === null ? '–' : `${v}%`)

/** 18 ต.ค. 69 */
export function thDate(d: Date, withYear = true) {
  return `${d.getDate()} ${TH_MONTHS[d.getMonth()]}${withYear ? ` ${String((d.getFullYear() + 543) % 100).padStart(2, '0')}` : ''}`
}
/** 18 ต.ค. */
export const thDay = (d: Date) => thDate(d, false)
export const thDow = (d: Date) => TH_DOW[d.getDay()]
export const time = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

export function thRange(from: Date, to: Date) {
  if (from.getTime() === to.getTime()) return thDate(from)
  const sameYear = from.getFullYear() === to.getFullYear()
  if (sameYear && from.getMonth() === to.getMonth()) return `${from.getDate()}–${thDate(to)}`
  return `${thDate(from, !sameYear)} – ${thDate(to)}`
}

/** วันนี้ / เมื่อวาน / 3 วันก่อน / 18 ต.ค. */
export function relative(d: Date) {
  const diff = Math.round((startOfDay(today()).getTime() - startOfDay(d).getTime()) / DAY)
  if (diff === 0) return `วันนี้ ${time(d)}`
  if (diff === 1) return `เมื่อวาน ${time(d)}`
  if (diff < 7) return `${diff} วันก่อน`
  return thDate(d)
}

export function phone(p: string) {
  const s = p.replace(/\D/g, '')
  return s.length === 10 ? `${s.slice(0, 3)}-${s.slice(3, 6)}-${s.slice(6)}` : p
}

export function delta(cur: number, prev: number) {
  if (prev === 0) return cur === 0 ? 0 : null
  return Math.round(((cur - prev) / prev) * 100)
}

/** ป้ายแกน X จาก key 'YYYY-MM-DD' */
export const keyLabel = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return thDay(new Date(y, m - 1, d))
}

/** "พ. 22 ต.ค." */
export const shortDay = (d: Date) => `${thDow(d)} ${thDay(d)}`

/** จำนวนวันจากวันนี้ถึงวันที่ d (บวก = อนาคต) */
export function daysFromToday(d: Date) {
  const t = new Date(); t.setHours(0, 0, 0, 0)
  const x = new Date(d); x.setHours(0, 0, 0, 0)
  return Math.round((x.getTime() - t.getTime()) / 86_400_000)
}

/** "พรุ่งนี้" / "อีก 3 วัน" / "วันนี้" / "เลย 2 วัน" */
export function relDay(d: Date) {
  const n = daysFromToday(d)
  if (n === 0) return 'วันนี้'
  if (n === 1) return 'พรุ่งนี้'
  if (n === -1) return 'เมื่อวาน'
  return n > 0 ? `อีก ${n} วัน` : `เลย ${-n} วัน`
}
