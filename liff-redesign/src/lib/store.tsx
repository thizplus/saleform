/**
 * Store จำลองในหน่วยความจำ — แทน API ของ LIFF
 *   GET  /liff/sites, /liff/sites/:code     → sites, getSite()
 *   POST /liff/sites                         → createSite()
 *   POST /liff/sites/:code/follow-ups        → addFollowUp()
 *   GET  /liff/sites/check-duplicate         → findNearby() / findByPhone()
 * ตอนต่อของจริง: เปลี่ยนเป็น React Query เรียก API เดิมของ _liff
 */
import * as React from 'react'
import {
  addDays, overdueDays, reports as seedReports, repById, reps, sites as seedSites, startOfDay, today,
  type Report, type Site, type SiteStatus,
} from './data'

export const ME = reps[0] // ผู้ใช้ที่เปิด LIFF อยู่ (บอม)

export const OPTIONS = {
  customerTypes: ['ใหม่', 'เก่า'],
  decisionMakers: ['เจ้าของ', 'ผู้รับเหมา', 'วิศวกร', 'สถาปนิก', 'อื่นๆ'],
  stages: ['เริ่มก่อสร้าง', 'กำลังสร้าง', 'ใกล้เสร็จ', 'รอตัดสินใจ', 'เสนอราคาแล้ว', 'อื่นๆ'],
  lostReasons: ['ราคาสูง', 'ใช้คู่แข่ง', 'ส่งช้า', 'เปลี่ยนใจ', 'อื่นๆ'],
  competitors: ['ร้านเจริญชัยค้าเหล็ก', 'หจก.ทวีวัสดุ', 'ร้านเฮงเฮงสตีล', 'ห้างวัสดุก่อสร้างในเมือง', 'ร้านโชคดีวัสดุ'],
  products: ['เหล็กเส้น', 'เหล็กกล่อง', 'H-beam', 'เหล็กตัวซี', 'ไวร์เมช', 'เมทัลชีท', 'เหล็กฉาก'],
}

export interface NewSiteInput {
  lat: number; lng: number; tambon: string; amphoe: string
  phone: string; customerName: string; contractorName: string
  customerType: string; decisionMaker: string; stage: string
  note: string; nextFollowUp: Date; photos: string[]
}
export interface FollowUpInput {
  status: SiteStatus; stage: string; note: string; nextFollowUp: Date | null
  lostReason: string | null; competitor: string | null; photos: string[]
}

interface Store {
  sites: Site[]
  reportsOf: (siteId: string) => (Report & { photoUrls?: string[] })[]
  getSite: (code: string) => Site | undefined
  createSite: (input: NewSiteInput) => Site
  addFollowUp: (code: string, input: FollowUpInput) => Site
}

const Ctx = React.createContext<Store | null>(null)

let counter = 0
const uid = (p: string) => `${p}-new-${Date.now()}-${counter++}`

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [sites, setSites] = React.useState<Site[]>(seedSites)
  const [extra, setExtra] = React.useState<(Report & { photoUrls?: string[] })[]>([])

  const value = React.useMemo<Store>(() => {
    const reportsOf = (siteId: string) =>
      [...extra.filter((r) => r.siteId === siteId), ...seedReports.filter((r) => r.siteId === siteId)]
        .sort((a, b) => b.date.getTime() - a.date.getTime())
    return {
      sites,
      reportsOf,
      getSite: (code) => sites.find((s) => s.siteCode === code),
      createSite: (input) => {
        const now = new Date()
        const yy = String((now.getFullYear() + 543) % 100).padStart(2, '0')
        const prefix = `${yy}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
        const seq = sites.filter((s) => s.siteCode.startsWith(prefix)).length + 1
        const site: Site = {
          id: uid('site'), siteCode: `${prefix}-${String(seq).padStart(2, '0')}`, repId: ME.id,
          customerName: input.customerName || (input.contractorName ? `ช่าง${input.contractorName}` : 'ไม่ระบุชื่อ'),
          customerType: input.customerType, contractorName: input.contractorName, decisionMaker: input.decisionMaker,
          phone: input.phone, lat: input.lat, lng: input.lng, address: '', amphoe: input.amphoe, tambon: input.tambon,
          stage: input.stage || 'เริ่มก่อสร้าง', status: 'following', lostReason: null, competitor: null,
          expectedOrderDate: null, nextFollowUp: input.nextFollowUp, createdAt: now, closedAt: null, lastReportAt: now,
          reportCount: 1, photoCount: input.photos.length,
        }
        setSites((s) => [site, ...s])
        setExtra((r) => [{
          id: uid('rep'), siteId: site.id, repId: ME.id, type: 'new', date: now, stage: site.stage, status: 'following',
          note: input.note, nextFollowUp: input.nextFollowUp, decisionMaker: input.decisionMaker, lostReason: null,
          competitor: null, photos: input.photos.length, photoUrls: input.photos,
        }, ...r])
        return site
      },
      addFollowUp: (code, input) => {
        const now = new Date()
        const cur = sites.find((s) => s.siteCode === code)!
        const next: Site = {
          ...cur, status: input.status, stage: input.stage || cur.stage, nextFollowUp: input.status === 'following' ? input.nextFollowUp : null,
          lostReason: input.lostReason, competitor: input.competitor, closedAt: input.status === 'following' ? null : now,
          lastReportAt: now, reportCount: cur.reportCount + 1, photoCount: cur.photoCount + input.photos.length,
        }
        setSites((s) => s.map((x) => (x.id === cur.id ? next : x)))
        setExtra((r) => [{
          id: uid('rep'), siteId: cur.id, repId: ME.id, type: 'follow_up', date: now, stage: next.stage, status: input.status,
          note: input.note, nextFollowUp: next.nextFollowUp, decisionMaker: cur.decisionMaker, lostReason: input.lostReason,
          competitor: input.competitor, photos: input.photos.length, photoUrls: input.photos,
        }, ...r])
        return next
      },
    }
  }, [sites, extra])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = React.useContext(Ctx)
  if (!v) throw new Error('useStore outside provider')
  return v
}

/* ------------------------------------------------------------ ระยะทาง / ตรวจซ้ำ */
export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371000, toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(bLat - aLat), dLng = toRad(bLng - aLng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export interface DupMatch { site: Site; reason: 'phone' | 'nearby'; distance?: number; isMine: boolean; ownerName: string }

/** เหมือน GET /liff/sites/check-duplicate — งานที่ยังตามอยู่ เบอร์ตรง หรืออยู่ในรัศมี 150 ม. */
export function checkDuplicate(sites: Site[], opts: { phone?: string; lat?: number | null; lng?: number | null }): DupMatch[] {
  const out: DupMatch[] = []
  const digits = opts.phone?.replace(/\D/g, '') ?? ''
  for (const s of sites) {
    if (s.status !== 'following') continue
    const owner = repById.get(s.repId)!
    if (digits.length === 10 && s.phone === digits) {
      out.push({ site: s, reason: 'phone', isMine: s.repId === ME.id, ownerName: owner.nickname })
      continue
    }
    if (opts.lat != null && opts.lng != null) {
      const d = distanceM(opts.lat, opts.lng, s.lat, s.lng)
      if (d <= 150) out.push({ site: s, reason: 'nearby', distance: Math.round(d), isMine: s.repId === ME.id, ownerName: owner.nickname })
    }
  }
  return out.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))
}

/** หาตำบล/อำเภอจากหน้างานที่ใกล้ที่สุด (แทน reverse geocode) */
export function guessArea(sites: Site[], lat: number, lng: number) {
  let best = sites[0], bestD = Infinity
  for (const s of sites) {
    const d = distanceM(lat, lng, s.lat, s.lng)
    if (d < bestD) { best = s; bestD = d }
  }
  return { tambon: best.tambon, amphoe: best.amphoe }
}

export const myOverdue = (s: Site) => overdueDays(s)
export { addDays, startOfDay, today }
