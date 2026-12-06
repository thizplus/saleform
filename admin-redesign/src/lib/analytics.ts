/**
 * ตัวคำนวณรายงาน — รูปแบบผลลัพธ์ตั้งใจให้ตรงกับ API ฝั่ง backend
 * (GET /admin/analytics/summary, /by-rep, /trend, /by-area, /lost-reasons, /activity)
 *
 * นิยามที่ใช้ทั้งระบบ (ควรใช้แบบเดียวกันใน SQL):
 *   วิ่งงาน      = จำนวนรายงาน (งานใหม่ + ติดตาม) ที่ report_date อยู่ในช่วง
 *   งานใหม่      = รายงานประเภท new ในช่วง
 *   จบได้/จบที่อื่น/ยกเลิก = หน้างานที่ "ปิด" ในช่วง (ตามวันปิดงาน closed_at ไม่ใช่วันเปิดงาน)
 *   ตามต่อ       = หน้างานที่ยังเปิดอยู่ ณ ปัจจุบัน (ไม่ขึ้นกับช่วงเวลา)
 *   ปิดได้ %     = จบได้ ÷ (จบได้ + จบที่อื่น)
 */
import {
  DAY, addDays, dayKey, overdueDays, reports, repById, sites, startOfDay, today,
  type Report, type Site, type SiteStatus,
} from './data'

export interface Range { from: Date; to: Date } // to = รวมวันสุดท้าย
export interface Filters { range: Range; repId: string | null; amphoe: string | null }

const inRange = (d: Date | null, r: Range) =>
  !!d && d >= startOfDay(r.from) && d < addDays(startOfDay(r.to), 1)

export function previousRange(r: Range): Range {
  const days = Math.round((startOfDay(r.to).getTime() - startOfDay(r.from).getTime()) / DAY) + 1
  return { from: addDays(r.from, -days), to: addDays(r.from, -1) }
}

function matchSite(s: Site, f: Pick<Filters, 'repId' | 'amphoe'>) {
  return (!f.repId || s.repId === f.repId) && (!f.amphoe || s.amphoe === f.amphoe)
}
function matchReport(r: Report, f: Pick<Filters, 'repId' | 'amphoe'>) {
  if (f.repId && r.repId !== f.repId) return false
  if (f.amphoe) {
    const s = siteOf(r)
    if (!s || s.amphoe !== f.amphoe) return false
  }
  return true
}
const siteMap = new Map(sites.map((s) => [s.id, s]))
const siteOf = (r: Report) => siteMap.get(r.siteId)

export const winRate = (won: number, lost: number) => (won + lost > 0 ? Math.round((won / (won + lost)) * 100) : null)

export interface Totals {
  visits: number; newSites: number; followUps: number
  won: number; lost: number; cancelled: number
  winRate: number | null
  avgDaysToWin: number | null
}

export function totals(f: Filters, range = f.range): Totals {
  const rs = reports.filter((r) => inRange(r.date, range) && matchReport(r, f))
  const closed = sites.filter((s) => matchSite(s, f) && inRange(s.closedAt, range))
  const won = closed.filter((s) => s.status === 'won')
  const lost = closed.filter((s) => s.status === 'lost').length
  const days = won.map((s) => (s.closedAt!.getTime() - s.createdAt.getTime()) / DAY)
  return {
    visits: rs.length,
    newSites: rs.filter((r) => r.type === 'new').length,
    followUps: rs.filter((r) => r.type === 'follow_up').length,
    won: won.length,
    lost,
    cancelled: closed.filter((s) => s.status === 'cancelled').length,
    winRate: winRate(won.length, lost),
    avgDaysToWin: days.length ? Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10 : null,
  }
}

export interface Pipeline { following: number; dueToday: number; overdue: number; upcoming: number }
export function pipeline(f: Pick<Filters, 'repId' | 'amphoe'>): Pipeline {
  const open = sites.filter((s) => s.status === 'following' && matchSite(s, f))
  let dueToday = 0, overdue = 0
  for (const s of open) {
    const d = overdueDays(s)
    if (d === 0) dueToday++
    else if (d !== null && d > 0) overdue++
  }
  return { following: open.length, dueToday, overdue, upcoming: open.length - dueToday - overdue }
}

/** ซีรีส์รายวัน (หรือรายสัปดาห์) — วิ่งงานแยกงานใหม่/ติดตาม + ผลลัพธ์ที่ปิดในวันนั้น */
export interface DailyPoint { key: string; date: Date; newSites: number; followUps: number; visits: number; won: number; lost: number }
export function daily(f: Filters, bucket: 'day' | 'week' = 'day'): DailyPoint[] {
  const start = startOfDay(f.range.from)
  const end = startOfDay(f.range.to)
  const points: DailyPoint[] = []
  const idx = new Map<string, DailyPoint>()
  const bucketStart = (d: Date) => {
    if (bucket === 'day') return startOfDay(d)
    const s = startOfDay(d)
    const dow = (s.getDay() + 6) % 7 // จันทร์ = 0
    return addDays(s, -dow)
  }
  for (let d = bucketStart(start); d <= end; d = addDays(d, bucket === 'day' ? 1 : 7)) {
    const p = { key: dayKey(d), date: d, newSites: 0, followUps: 0, visits: 0, won: 0, lost: 0 }
    points.push(p)
    idx.set(p.key, p)
  }
  for (const r of reports) {
    if (!inRange(r.date, f.range) || !matchReport(r, f)) continue
    const p = idx.get(dayKey(bucketStart(r.date)))
    if (!p) continue
    p.visits++
    if (r.type === 'new') p.newSites++
    else p.followUps++
  }
  for (const s of sites) {
    if (!matchSite(s, f) || !inRange(s.closedAt, f.range)) continue
    const p = idx.get(dayKey(bucketStart(s.closedAt!)))
    if (!p) continue
    if (s.status === 'won') p.won++
    if (s.status === 'lost') p.lost++
  }
  return points
}

export interface RepRow extends Totals, Pipeline {
  repId: string; nickname: string; displayName: string; areas: string[]
  sitesOwned: number
}
export function byRep(f: Filters): RepRow[] {
  const ids = [...repById.values()].filter((r) => r.status === 'active' && (!f.repId || r.id === f.repId))
  return ids.map((rep) => {
    const ff = { ...f, repId: rep.id }
    return {
      repId: rep.id,
      nickname: rep.nickname,
      displayName: rep.displayName,
      areas: rep.areas,
      sitesOwned: sites.filter((s) => matchSite(s, ff)).length,
      ...totals(ff),
      ...pipeline(ff),
    }
  })
}

export interface AreaRow extends Totals, Pipeline { amphoe: string; tambon?: string; children?: AreaRow[] }
export function byArea(f: Filters): AreaRow[] {
  const amphoes = [...new Set(sites.filter((s) => matchSite(s, f)).map((s) => s.amphoe))]
  return amphoes
    .map((amphoe) => {
      const ff = { ...f, amphoe }
      const tambons = [...new Set(sites.filter((s) => matchSite(s, ff)).map((s) => s.tambon))]
      const children = tambons.map((tambon) => areaTotals(ff, tambon)).sort((a, b) => b.visits - a.visits)
      return { amphoe, ...totals(ff), ...pipeline(ff), children }
    })
    .sort((a, b) => b.visits - a.visits)
}
function areaTotals(f: Filters, tambon: string): AreaRow {
  const ss = sites.filter((s) => matchSite(s, f) && s.tambon === tambon)
  const ids = new Set(ss.map((s) => s.id))
  const rs = reports.filter((r) => ids.has(r.siteId) && inRange(r.date, f.range) && (!f.repId || r.repId === f.repId))
  const closed = ss.filter((s) => inRange(s.closedAt, f.range))
  const won = closed.filter((s) => s.status === 'won').length
  const lost = closed.filter((s) => s.status === 'lost').length
  const open = ss.filter((s) => s.status === 'following')
  const od = open.map(overdueDays)
  return {
    amphoe: f.amphoe!, tambon,
    visits: rs.length, newSites: rs.filter((r) => r.type === 'new').length, followUps: rs.filter((r) => r.type === 'follow_up').length,
    won, lost, cancelled: closed.filter((s) => s.status === 'cancelled').length, winRate: winRate(won, lost), avgDaysToWin: null,
    following: open.length, dueToday: od.filter((d) => d === 0).length, overdue: od.filter((d) => d !== null && d > 0).length,
    upcoming: od.filter((d) => d !== null && d < 0).length,
  }
}

export interface CountRow { name: string; count: number }
export function lostBreakdown(f: Filters) {
  const lost = sites.filter((s) => s.status === 'lost' && matchSite(s, f) && inRange(s.closedAt, f.range))
  const count = (key: (s: Site) => string | null) => {
    const m = new Map<string, number>()
    for (const s of lost) {
      const k = key(s)
      if (k) m.set(k, (m.get(k) ?? 0) + 1)
    }
    return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
  }
  return {
    total: lost.length,
    sites: lost.sort((a, b) => b.closedAt!.getTime() - a.closedAt!.getTime()),
    reasons: count((s) => s.lostReason),
    competitors: count((s) => s.competitor),
    byStage: count((s) => s.stage),
  }
}

/** จำนวนรายงานต่อวัน (heatmap) */
export function activity(repId: string | null, from: Date, to: Date) {
  const m = new Map<string, number>()
  for (const r of reports) {
    if (repId && r.repId !== repId) continue
    if (!inRange(r.date, { from, to })) continue
    const k = dayKey(r.date)
    m.set(k, (m.get(k) ?? 0) + 1)
  }
  return m
}

export function followUps(f: Pick<Filters, 'repId' | 'amphoe'>) {
  return sites
    .filter((s) => s.status === 'following' && matchSite(s, f))
    .map((s) => ({ site: s, overdue: overdueDays(s)! }))
    .sort((a, b) => b.overdue - a.overdue)
}

export function recentActivity(f: Filters, limit = 12) {
  return reports.filter((r) => matchReport(r, f) && r.date <= new Date()).slice(0, limit)
}

export const STATUS_LABEL: Record<SiteStatus, string> = {
  following: 'ตามต่อ', won: 'จบได้', lost: 'จบที่อื่น', cancelled: 'ยกเลิก',
}

export const isToday = (d: Date) => dayKey(d) === dayKey(today())
