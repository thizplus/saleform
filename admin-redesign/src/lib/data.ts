/**
 * ชั้นข้อมูลจำลอง (mock) — โหลด seed.json แล้วแปลง "วันนับจากวันนี้" เป็นวันที่จริง
 *
 * ตอนต่อ backend จริง: แทนที่ไฟล์นี้ด้วยการเรียก API
 *   GET /admin/sites, /admin/reps, /admin/sites/:code (timeline)
 * ส่วน lib/analytics.ts เป็นตัวคำนวณที่ backend ควรทำใน SQL (ดู README)
 */
import raw from '@/data/seed.json'

export type SiteStatus = 'following' | 'won' | 'lost' | 'cancelled'
export type RepStatus = 'active' | 'pending' | 'inactive'

export interface Rep {
  id: string
  nickname: string
  displayName: string
  areas: string[]
  status: RepStatus
  joinedAt: Date
}

export interface Report {
  id: string
  siteId: string
  repId: string
  type: 'new' | 'follow_up'
  date: Date
  stage: string
  status: SiteStatus
  note: string
  nextFollowUp: Date | null
  decisionMaker: string
  lostReason: string | null
  competitor: string | null
  photos: number
}

export interface Site {
  id: string
  siteCode: string
  repId: string
  customerName: string
  customerType: string
  contractorName: string
  decisionMaker: string
  phone: string
  lat: number
  lng: number
  address: string
  amphoe: string
  tambon: string
  stage: string
  status: SiteStatus
  lostReason: string | null
  competitor: string | null
  expectedOrderDate: Date | null
  nextFollowUp: Date | null
  createdAt: Date
  /** วันที่ปิดงาน (รายงานสุดท้ายที่เปลี่ยนสถานะเป็น won/lost/cancelled) — backend ควรมีคอลัมน์ closed_at */
  closedAt: Date | null
  lastReportAt: Date
  reportCount: number
  photoCount: number
}

export const DAY = 86_400_000

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}
export function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes())
}
export function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const TODAY = startOfDay(new Date())
export const today = () => TODAY

function at(day: number, time = '09:00') {
  const [h, m] = time.split(':').map(Number)
  const d = addDays(TODAY, day)
  d.setHours(h, m)
  // รายงานของวันนี้ต้องไม่เกินเวลาปัจจุบัน
  const now = new Date()
  return d > now ? new Date(now.getTime() - 10 * 60_000) : d
}
const dateOnly = (day: number | null) => (day === null ? null : addDays(TODAY, day))

type RawData = {
  reps: { id: string; nickname: string | null; displayName: string; areas: string[]; status: RepStatus; joinedDay: number }[]
  sites: {
    id: string; repId: string; customerName: string; customerType: string; contractorName: string; decisionMaker: string
    phone: string; lat: number; lng: number; address: string; amphoe: string; tambon: string; stage: string; status: SiteStatus
    lostReason: string | null; competitor: string | null; expectedDay: number | null; nextDay: number | null
    createdDay: number; createdTime: string
  }[]
  reports: {
    id: string; siteId: string; repId: string; type: 'new' | 'follow_up'; day: number; time: string; stage: string
    status: SiteStatus; note: string; nextDay: number | null; decisionMaker: string; lostReason: string | null
    competitor: string | null; photos: number
  }[]
}
const data = raw as RawData

export const reps: Rep[] = data.reps.map((r) => ({
  id: r.id,
  nickname: r.nickname ?? r.displayName.split(' ')[0],
  displayName: r.displayName,
  areas: r.areas,
  status: r.status,
  joinedAt: dateOnly(r.joinedDay)!,
}))
export const repById = new Map(reps.map((r) => [r.id, r]))

export const reports: Report[] = data.reports
  .map((r) => ({
    id: r.id,
    siteId: r.siteId,
    repId: r.repId,
    type: r.type,
    date: at(r.day, r.time),
    stage: r.stage,
    status: r.status,
    note: r.note,
    nextFollowUp: dateOnly(r.nextDay),
    decisionMaker: r.decisionMaker,
    lostReason: r.lostReason,
    competitor: r.competitor,
    photos: r.photos,
  }))
  .sort((a, b) => b.date.getTime() - a.date.getTime())

const reportsBySite = new Map<string, Report[]>()
for (const r of reports) {
  const list = reportsBySite.get(r.siteId) ?? []
  list.push(r)
  reportsBySite.set(r.siteId, list)
}
export const siteReports = (siteId: string) => reportsBySite.get(siteId) ?? []

// รหัสหน้างาน YYMMDD-NN (พ.ศ.) เรียงตามเวลาที่เปิดงานในแต่ละวัน
const sitesSorted = [...data.sites].sort((a, b) => a.createdDay - b.createdDay || a.createdTime.localeCompare(b.createdTime))
const seqByDay = new Map<number, number>()
const codeById = new Map<string, string>()
for (const s of sitesSorted) {
  const n = (seqByDay.get(s.createdDay) ?? 0) + 1
  seqByDay.set(s.createdDay, n)
  const d = addDays(TODAY, s.createdDay)
  const yy = String((d.getFullYear() + 543) % 100).padStart(2, '0')
  codeById.set(s.id, `${yy}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(n).padStart(2, '0')}`)
}

export const sites: Site[] = data.sites
  .map((s) => {
    const rs = siteReports(s.id)
    const closing = s.status !== 'following' ? rs[0] : undefined
    return {
      id: s.id,
      siteCode: codeById.get(s.id)!,
      repId: s.repId,
      customerName: s.customerName,
      customerType: s.customerType,
      contractorName: s.contractorName,
      decisionMaker: s.decisionMaker,
      phone: s.phone,
      lat: s.lat,
      lng: s.lng,
      address: s.address,
      amphoe: s.amphoe,
      tambon: s.tambon,
      stage: s.stage,
      status: s.status,
      lostReason: s.lostReason,
      competitor: s.competitor,
      expectedOrderDate: dateOnly(s.expectedDay),
      nextFollowUp: dateOnly(s.nextDay),
      createdAt: at(s.createdDay, s.createdTime),
      closedAt: closing ? closing.date : null,
      lastReportAt: rs[0]?.date ?? at(s.createdDay, s.createdTime),
      reportCount: rs.length,
      photoCount: rs.reduce((n, r) => n + r.photos, 0),
    }
  })
  .sort((a, b) => b.lastReportAt.getTime() - a.lastReportAt.getTime())

export const siteById = new Map(sites.map((s) => [s.id, s]))
export const siteByCode = new Map(sites.map((s) => [s.siteCode, s]))

export const AMPHOES = [...new Set(sites.map((s) => s.amphoe))].sort((a, b) => a.localeCompare(b, 'th'))
export const activeReps = reps.filter((r) => r.status === 'active')

/** ระยะเลยกำหนด (วัน) ของงานที่ยังตามอยู่ — ค่าบวก = เลย, 0 = วันนี้ */
export function overdueDays(s: Site) {
  if (s.status !== 'following' || !s.nextFollowUp) return null
  return Math.round((TODAY.getTime() - startOfDay(s.nextFollowUp).getTime()) / DAY)
}

/** ลำดับเซลล์ (ใช้กำหนดเฉดของ avatar ให้คงที่) */
export const repIndex = (id: string) => reps.findIndex((r) => r.id === id)
