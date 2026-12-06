import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BarChart3, ChevronRight, Phone, Plus, Search, X } from 'lucide-react'
import { cn } from 'cn'
import { Avatar, StatusBadge } from '@/components/shared'
import { ME, useStore } from '@/lib/store'
import { overdueDays, type Site } from '@/lib/data'
import { relative } from '@/lib/fmt'

const TABS = [
  { id: 'today', label: 'วันนี้', test: (s: Site) => overdueDays(s) === 0 },
  { id: 'overdue', label: 'เลยกำหนด', test: (s: Site) => (overdueDays(s) ?? -1) > 0 },
  { id: 'following', label: 'ตามอยู่', test: (s: Site) => s.status === 'following' },
  { id: 'all', label: 'ทั้งหมด', test: () => true },
] as const
type TabId = (typeof TABS)[number]['id']

/** L4 — งานของฉัน: ไม่มี header ติดบน เหลือแค่แถบแท็บที่ติดตอนเลื่อน (สูง 48px) */
export function HomePage() {
  const { sites } = useStore()
  const navigate = useNavigate()
  const mine = sites.filter((s) => s.repId === ME.id)
  const [tab, setTab] = React.useState<TabId>(() => (mine.some(TABS[0].test) ? 'today' : 'following'))
  const [q, setQ] = React.useState('')

  const count = (id: TabId) => mine.filter(TABS.find((t) => t.id === id)!.test).length
  const active = TABS.find((t) => t.id === tab)!
  const term = q.trim().toLowerCase()
  const list = (term ? mine : mine.filter(active.test))
    .filter((s) => !term || [s.customerName, s.contractorName, s.phone, s.siteCode, s.tambon].some((v) => v.toLowerCase().includes(term)))
    .sort((a, b) =>
      tab === 'all' || term
        ? b.lastReportAt.getTime() - a.lastReportAt.getTime()
        : (overdueDays(b) ?? -99) - (overdueDays(a) ?? -99) || b.lastReportAt.getTime() - a.lastReportAt.getTime())

  return (
    <div className="min-h-full pb-24">
      {/* ทักทาย + ตัวเลขวันนี้ (เลื่อนหายไปพร้อมเนื้อหา) */}
      <div className="px-4 pt-4">
        <div className="flex items-center gap-3">
          <Avatar name={ME.nickname} />
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-bold">สวัสดี {ME.nickname}</div>
            <div className="truncate text-xs text-muted-foreground">{ME.areas.map((a) => `อ.${a}`).join(' · ')}</div>
          </div>
          <Link to="/stats" className="flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-bold active:bg-muted">
            <BarChart3 className="size-4" /> ผลงาน
          </Link>
        </div>

        <label className="relative mt-4 block">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อ เบอร์ รหัสงาน ตำบล"
            className="h-11 w-full rounded-xl bg-muted/70 pr-9 pl-9 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/30" />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="ล้าง" className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full">
              <X className="size-4" />
            </button>
          )}
        </label>
      </div>

      {/* แท็บ — ติดบนตอนเลื่อน */}
      <div className="sticky top-0 z-10 mt-2 flex gap-1 overflow-x-auto border-b bg-background/95 px-4 py-2 backdrop-blur no-scrollbar">
        {term ? (
          <span className="py-1.5 text-sm text-muted-foreground">ผลการค้นหา <b className="num text-foreground">{list.length}</b> งาน</span>
        ) : (
          TABS.map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)}
              className={cn('flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm',
                tab === t.id ? 'bg-primary font-bold text-primary-foreground' : 'text-muted-foreground')}>
              {t.label}
              <span className={cn('num rounded-full px-1.5 text-xs', tab !== t.id && t.id === 'overdue' && count(t.id) > 0 ? 'bg-warning-soft font-bold text-warning-ink' : 'opacity-80')}>{count(t.id)}</span>
            </button>
          ))
        )}
      </div>

      {/* รายการแบบกะทัดรัด: 2 บรรทัดต่องาน */}
      {list.length === 0 ? (
        <div className="px-6 py-14 text-center text-sm text-muted-foreground">
          {term ? 'ไม่พบงานที่ค้นหา' : tab === 'today' ? 'วันนี้ไม่มีงานที่ต้องตาม 🎉' : 'ไม่มีงานในรายการนี้'}
        </div>
      ) : (
        <ul className="divide-y">
          {list.map((s) => (
            <li key={s.id} className="flex items-center gap-2 pr-2">
              <button type="button" onClick={() => navigate(`/sites/${s.siteCode}`)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left active:bg-muted/50">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-bold">{s.customerName}</span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    <span className="num">#{s.siteCode}</span> · ต.{s.tambon} · {s.stage} · {relative(s.lastReportAt)}
                  </div>
                </div>
                <StatusBadge status={s.status} overdue={overdueDays(s)} />
              </button>
              {s.status === 'following' && s.phone ? (
                <a href={`tel:${s.phone}`} aria-label={`โทร ${s.customerName}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground active:bg-muted">
                  <Phone className="size-[18px]" />
                </a>
              ) : (
                <ChevronRight className="mx-2.5 size-5 shrink-0 text-muted-foreground/50" />
              )}
            </li>
          ))}
        </ul>
      )}

      {/* ปุ่มหลัก — ลอยมุมขวาล่าง ไม่กินพื้นที่ทั้งแถบ */}
      <button type="button" onClick={() => navigate('/new')}
        className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex h-14 items-center gap-2 rounded-full bg-primary pr-5 pl-4 text-base font-bold text-primary-foreground shadow-lg shadow-black/20 active:scale-[0.97]">
        <Plus className="size-5" /> รายงานงานใหม่
      </button>
    </div>
  )
}
