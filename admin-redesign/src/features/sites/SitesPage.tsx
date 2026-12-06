import * as React from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, Camera, ChevronLeft, ChevronRight, MapPin, Navigation, Phone, Search } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card } from '@/components/ui/card'
import { PageHeader, RepAvatar, StatusBadge } from '@/components/shared'
import { AmphoeSelect, RepSelect } from '@/components/shared/filter-bar'
import { overdueDays, repById, repIndex, siteByCode, siteReports, sites, type Site } from '@/lib/data'
import { n, phone, relative, thDate, time } from '@/lib/fmt'

const TABS = [
  { id: 'all', label: 'ทั้งหมด', test: () => true },
  { id: 'following', label: 'ตามต่อ', test: (s: Site) => s.status === 'following' },
  { id: 'today', label: 'วันนี้', test: (s: Site) => overdueDays(s) === 0 },
  { id: 'overdue', label: 'เลยกำหนด', test: (s: Site) => (overdueDays(s) ?? -1) > 0 },
  { id: 'won', label: 'จบได้', test: (s: Site) => s.status === 'won' },
  { id: 'lost', label: 'จบที่อื่น', test: (s: Site) => s.status === 'lost' },
  { id: 'cancelled', label: 'ยกเลิก', test: (s: Site) => s.status === 'cancelled' },
] as const

type SortKey = 'lastReportAt' | 'createdAt' | 'nextFollowUp' | 'reportCount'
const PAGE = 15

export function SitesPage() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = React.useState('')
  const [tab, setTab] = React.useState<string>(params.get('status') ?? 'all')
  const [repId, setRepId] = React.useState<string | null>(params.get('rep'))
  const [amphoe, setAmphoe] = React.useState<string | null>(null)
  const [sort, setSort] = React.useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'lastReportAt', dir: -1 })
  const [page, setPage] = React.useState(0)
  const code = params.get('code')
  const selected = code ? siteByCode.get(code) ?? null : null

  const base = sites.filter((s) => {
    if (repId && s.repId !== repId) return false
    if (amphoe && s.amphoe !== amphoe) return false
    if (q) {
      const t = q.trim().toLowerCase()
      return [s.customerName, s.contractorName, s.phone, s.siteCode, s.tambon].some((v) => v.toLowerCase().includes(t))
    }
    return true
  })
  const active = TABS.find((t) => t.id === tab) ?? TABS[0]
  const rows = base.filter(active.test).sort((a, b) => {
    const va = a[sort.key], vb = b[sort.key]
    const x = va instanceof Date ? va.getTime() : (va as number | null) ?? -Infinity
    const y = vb instanceof Date ? vb.getTime() : (vb as number | null) ?? -Infinity
    return x > y ? sort.dir : x < y ? -sort.dir : 0
  })
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const view = rows.slice(page * PAGE, page * PAGE + PAGE)
  React.useEffect(() => setPage(0), [q, tab, repId, amphoe, sort])

  const open = (s: Site | null) => {
    const p = new URLSearchParams(params)
    if (s) p.set('code', s.siteCode)
    else p.delete('code')
    setParams(p, { replace: true })
  }
  const SortHead = ({ k, children, className }: { k: SortKey; children: React.ReactNode; className?: string }) => (
    <TableHead className={className}>
      <button type="button" className={cn('inline-flex items-center gap-1 hover:text-foreground', sort.key === k && 'text-foreground')}
        onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? (s.dir === 1 ? -1 : 1) : -1 }))}>
        {children}{sort.key === k && (sort.dir === -1 ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </button>
    </TableHead>
  )

  return (
    <>
      <PageHeader title="หน้างาน" description={`ทั้งหมด ${n(sites.length)} งาน · ค้นหาด้วยชื่อลูกค้า ช่าง เบอร์ รหัสงาน หรือตำบล`} />

      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-3 border-b p-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา…" className="h-9 pl-8" />
          </div>
          <div className="flex flex-wrap gap-2">
            <RepSelect value={repId} onChange={setRepId} />
            <AmphoeSelect value={amphoe} onChange={setAmphoe} />
          </div>
        </div>
        <div className="flex gap-1 overflow-x-auto border-b px-3 py-2">
          {TABS.map((t) => {
            const c = base.filter(t.test).length
            return (
              <button key={t.id} type="button" onClick={() => setTab(t.id)}
                className={cn('flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors',
                  tab === t.id ? 'bg-primary font-bold text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                {t.label}
                <span className={cn('num rounded px-1 text-xs', tab === t.id ? 'bg-primary-foreground/20' : t.id === 'overdue' && c ? 'bg-warning-soft text-warning-ink' : 'bg-muted')}>{c}</span>
              </button>
            )
          })}
        </div>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">หน้างาน</TableHead>
              <TableHead>เซลล์</TableHead>
              <TableHead>พื้นที่</TableHead>
              <TableHead>ขั้นตอน</TableHead>
              <TableHead>สถานะ</TableHead>
              <SortHead k="nextFollowUp">นัดถัดไป</SortHead>
              <SortHead k="reportCount" className="text-right">ครั้ง</SortHead>
              <SortHead k="lastReportAt" className="pr-4">อัปเดตล่าสุด</SortHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {view.map((s) => {
              const rep = repById.get(s.repId)!
              return (
                <TableRow key={s.id} className="cursor-pointer" onClick={() => open(s)}>
                  <TableCell className="pl-4">
                    <div className="font-bold">{s.customerName}</div>
                    <div className="text-xs text-muted-foreground"><span className="num">#{s.siteCode}</span>{s.contractorName && ` · ช่าง${s.contractorName}`}</div>
                  </TableCell>
                  <TableCell><span className="flex items-center gap-2"><RepAvatar name={rep.nickname} index={repIndex(rep.id)} size="sm" />{rep.nickname}</span></TableCell>
                  <TableCell className="text-muted-foreground">ต.{s.tambon} อ.{s.amphoe}</TableCell>
                  <TableCell>{s.stage}</TableCell>
                  <TableCell><StatusBadge status={s.status} overdue={overdueDays(s)} /></TableCell>
                  <TableCell className="num text-muted-foreground">{s.nextFollowUp && s.status === 'following' ? thDate(s.nextFollowUp) : '–'}</TableCell>
                  <TableCell className="num text-right">{s.reportCount}</TableCell>
                  <TableCell className="num pr-4 text-muted-foreground">{relative(s.lastReportAt)}</TableCell>
                </TableRow>
              )
            })}
            {!view.length && (
              <TableRow><TableCell colSpan={8} className="h-32 text-center text-muted-foreground">ไม่พบหน้างาน</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
          <span className="num">{rows.length ? `${page * PAGE + 1}–${Math.min(rows.length, (page + 1) * PAGE)} จาก ${rows.length}` : '0 รายการ'}</span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="ก่อนหน้า"><ChevronLeft /></Button>
            <span className="num px-2">หน้า {page + 1}/{pages}</span>
            <Button variant="outline" size="icon-sm" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} aria-label="ถัดไป"><ChevronRight /></Button>
          </div>
        </div>
      </Card>

      <Sheet open={!!selected} onOpenChange={(o) => !o && open(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selected && <SiteDetail site={selected} />}
        </SheetContent>
      </Sheet>
    </>
  )
}

function SiteDetail({ site }: { site: Site }) {
  const rep = repById.get(site.repId)!
  const rs = siteReports(site.id)
  const facts: [string, string][] = ([
    ['เซลล์เจ้าของงาน', rep.nickname],
    ['ประเภทลูกค้า', site.customerType],
    ['ผู้ตัดสินใจ', site.decisionMaker],
    ['ขั้นตอน', site.stage],
    ['นัดถัดไป', site.status === 'following' && site.nextFollowUp ? thDate(site.nextFollowUp) : ''],
    ['คาดว่าจะสั่ง', site.expectedOrderDate ? thDate(site.expectedOrderDate) : ''],
    ['สาเหตุจบที่อื่น', site.lostReason ?? ''],
    ['ร้านที่ได้งาน', site.competitor ?? ''],
    ['เปิดงาน', thDate(site.createdAt)],
    ['ปิดงาน', site.closedAt ? thDate(site.closedAt) : ''],
  ] as [string, string][]).filter(([, v]) => v)

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="flex items-center gap-2 pr-8">
          <span className="num text-sm text-muted-foreground">#{site.siteCode}</span>
          <StatusBadge status={site.status} overdue={overdueDays(site)} />
        </div>
        <SheetTitle className="text-xl font-bold">{site.customerName}</SheetTitle>
        <SheetDescription>{site.contractorName ? `ช่าง${site.contractorName} · ` : ''}{site.address} ต.{site.tambon} อ.{site.amphoe}</SheetDescription>
        <div className="flex flex-wrap gap-2 pt-2">
          <Button variant="outline" size="sm" render={<a href={`tel:${site.phone}`} />}><Phone /> <span className="num">{phone(site.phone)}</span></Button>
          <Button variant="outline" size="sm" render={<a href={`https://www.google.com/maps/dir/?api=1&destination=${site.lat},${site.lng}`} target="_blank" rel="noreferrer" />}><Navigation /> นำทาง</Button>
          <Button variant="ghost" size="sm" disabled><MapPin /> <span className="num">{site.lat.toFixed(4)}, {site.lng.toFixed(4)}</span></Button>
        </div>
      </SheetHeader>

      <div className="space-y-6 px-4 pb-8">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-muted/50 p-4">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="text-sm font-bold">{v}</dd>
            </div>
          ))}
        </dl>

        <div>
          <h3 className="mb-3 text-sm font-bold">ประวัติการติดตาม <span className="num font-normal text-muted-foreground">({rs.length})</span></h3>
          <ol className="relative space-y-5 border-l pl-5">
            {rs.map((r, i) => (
              <li key={r.id} className="relative">
                <span className={cn('absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-popover',
                  r.status === 'won' ? 'bg-won' : r.status === 'lost' ? 'bg-lost' : i === 0 ? 'bg-foreground' : 'bg-muted-foreground/50')} />
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span className="num font-bold text-foreground">{thDate(r.date)} {time(r.date)}</span>
                  <span>{repById.get(r.repId)!.nickname}</span>
                  <span>· {r.type === 'new' ? 'งานใหม่' : 'ติดตาม'}</span>
                  <span>· {r.stage}</span>
                  {r.status !== 'following' && <StatusBadge status={r.status} />}
                </div>
                <p className="mt-1 text-sm leading-relaxed">{r.note}</p>
                {r.lostReason && <p className="mt-1 text-xs text-danger-ink">สาเหตุ: {r.lostReason}{r.competitor && ` · ${r.competitor}`}</p>}
                {r.nextFollowUp && <p className="mt-1 text-xs text-muted-foreground">นัดครั้งถัดไป {thDate(r.nextFollowUp)}</p>}
                {r.photos > 0 && (
                  <div className="mt-2 flex gap-1.5">
                    {Array.from({ length: r.photos }, (_, k) => (
                      <div key={k} className="flex size-14 items-center justify-center rounded-md bg-muted text-muted-foreground"><Camera className="size-4" /></div>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </>
  )
}
