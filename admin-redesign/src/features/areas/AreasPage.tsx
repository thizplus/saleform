import * as React from 'react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChevronRight } from 'lucide-react'
import { cn } from 'cn'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { KpiCard, OutcomeBar, OutcomeLegend, PageHeader, Panel, RepAvatar } from '@/components/shared'
import { FilterBar } from '@/components/shared/filter-bar'
import { byArea, totals, type AreaRow } from '@/lib/analytics'
import { activeReps, repIndex, sites, type Site } from '@/lib/data'
import { useFilters } from '@/lib/filters'
import { n, pct, thRange } from '@/lib/fmt'

const statusConfig = {
  won: { label: 'จบได้', color: 'var(--won)' },
  following: { label: 'ตามต่อ', color: 'var(--open)' },
  lost: { label: 'จบที่อื่น', color: 'var(--lost)' },
  cancelled: { label: 'ยกเลิก', color: 'var(--cancel)' },
} satisfies ChartConfig

export function AreasPage() {
  const f = useFilters()
  const ff = { ...f, amphoe: null }
  const rows = byArea(ff)
  const [open, setOpen] = React.useState<Set<string>>(new Set())
  const toggle = (a: string) => setOpen((s) => { const x = new Set(s); if (x.has(a)) x.delete(a); else x.add(a); return x })

  const busiest = rows[0]
  const best = [...rows].filter((r) => r.won + r.lost >= 3).sort((a, b) => (b.winRate ?? 0) - (a.winRate ?? 0))[0]
  const worst = [...rows].sort((a, b) => b.lost - a.lost)[0]
  const chartData = rows.map((r) => ({ name: `อ.${r.amphoe}`, won: r.won, following: r.following, lost: r.lost, cancelled: r.cancelled }))

  // ตาราง เซลล์ × อำเภอ (จำนวนวิ่งงาน)
  const matrix = activeReps.filter((r) => !f.repId || r.id === f.repId).map((rep) => ({
    rep,
    cells: rows.map((a) => totals({ ...ff, repId: rep.id, amphoe: a.amphoe }).visits),
  }))
  const matrixMax = Math.max(1, ...matrix.flatMap((m) => m.cells))

  return (
    <>
      <PageHeader title="สรุปตามพื้นที่" description={`ผลงานแยกอำเภอ / ตำบล · ${thRange(f.range.from, f.range.to)}`}>
        <FilterBar showArea={false} />
      </PageHeader>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard label="อำเภอที่มีงาน" value={rows.length} unit="อำเภอ" hint={`${new Set(sites.map((s) => s.tambon)).size} ตำบล`} />
        <KpiCard label="วิ่งงานมากสุด" value={busiest ? `อ.${busiest.amphoe}` : '–'} hint={busiest && <><b className="num">{busiest.visits}</b> ครั้ง</>} />
        <KpiCard label="ปิดได้ดีที่สุด" tone="won" value={best ? `อ.${best.amphoe}` : '–'} hint={best && <>ปิดได้ <b className="num">{pct(best.winRate)}</b> ({best.won}/{best.won + best.lost})</>} />
        <KpiCard label="เสียงานมากสุด" tone="lost" value={worst ? `อ.${worst.amphoe}` : '–'} hint={worst && <>จบที่อื่น <b className="num">{worst.lost}</b> งาน</>} />
      </section>

      <section className="grid gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-3" title="สถานะหน้างานแยกตามอำเภอ" description="จบได้ / จบที่อื่น / ยกเลิก = ปิดในช่วงนี้ · ตามต่อ = ยังเปิดอยู่ตอนนี้">
          <ChartContainer config={statusConfig} className="aspect-auto w-full" style={{ height: Math.max(220, chartData.length * 34 + 60) }}>
            <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 8 }} barCategoryGap={6}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} width={112} tick={{ fontSize: 12 }} />
              <XAxis type="number" tickLine={false} axisLine={false} allowDecimals={false} />
              <ChartTooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="won" stackId="s" fill="var(--color-won)" stroke="var(--card)" strokeWidth={1} />
              <Bar dataKey="following" stackId="s" fill="var(--color-following)" stroke="var(--card)" strokeWidth={1} />
              <Bar dataKey="lost" stackId="s" fill="var(--color-lost)" stroke="var(--card)" strokeWidth={1} />
              <Bar dataKey="cancelled" stackId="s" fill="var(--color-cancelled)" radius={[0, 4, 4, 0]} stroke="var(--card)" strokeWidth={1} />
            </BarChart>
          </ChartContainer>
        </Panel>
        <Panel className="xl:col-span-2" title="แผนที่หน้างาน" description="ตำแหน่ง GPS ของหน้างาน (ไม่มีแผนที่พื้นหลังในต้นแบบ)">
          <SiteScatter sites={sites.filter((s) => !f.repId || s.repId === f.repId)} />
        </Panel>
      </section>

      <Panel title="ตารางพื้นที่" description="คลิกอำเภอเพื่อดูรายตำบล" contentClassName="px-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">พื้นที่</TableHead>
              <TableHead className="text-right">วิ่งงาน</TableHead>
              <TableHead className="text-right">งานใหม่</TableHead>
              <TableHead className="text-right">จบได้</TableHead>
              <TableHead className="text-right">จบที่อื่น</TableHead>
              <TableHead className="text-right">ยกเลิก</TableHead>
              <TableHead className="text-right">ตามต่อ</TableHead>
              <TableHead className="text-right">เลยกำหนด</TableHead>
              <TableHead className="text-right">ปิดได้</TableHead>
              <TableHead className="min-w-36 pr-4"><OutcomeLegend withCancel className="font-normal" /></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((a) => (
              <React.Fragment key={a.amphoe}>
                <AreaTableRow row={a} label={`อ.${a.amphoe}`} expandable expanded={open.has(a.amphoe)} onToggle={() => toggle(a.amphoe)} />
                {open.has(a.amphoe) && a.children?.map((t) => <AreaTableRow key={t.tambon} row={t} label={`ต.${t.tambon}`} child />)}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </Panel>

      <Panel title="เซลล์ × อำเภอ" description="จำนวนวิ่งงานของแต่ละคนในแต่ละอำเภอ — เข้มมาก = วิ่งมาก" contentClassName="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-sm">
          <thead>
            <tr>
              <th />
              {rows.map((a) => <th key={a.amphoe} className="px-1 pb-1 text-left text-xs font-normal whitespace-nowrap text-muted-foreground">{a.amphoe}</th>)}
            </tr>
          </thead>
          <tbody>
            {matrix.map(({ rep, cells }) => (
              <tr key={rep.id}>
                <td className="pr-2 whitespace-nowrap"><span className="flex items-center gap-2 font-bold"><RepAvatar name={rep.nickname} index={repIndex(rep.id)} size="sm" />{rep.nickname}</span></td>
                {cells.map((v, i) => (
                  <td key={i}>
                    <Tooltip>
                      <TooltipTrigger render={<div />} className={cn('num flex h-9 min-w-12 items-center justify-center rounded-md text-xs font-bold', v === 0 && 'text-muted-foreground')}
                        style={{ background: v ? `color-mix(in oklab, var(--foreground) ${Math.round(8 + (v / matrixMax) * 72)}%, transparent)` : 'var(--muted)', color: v / matrixMax > 0.45 ? 'var(--background)' : undefined }}>
                        {v || '·'}
                      </TooltipTrigger>
                      <TooltipContent className="text-xs">{rep.nickname} · อ.{rows[i].amphoe}: <b className="num">{v}</b> ครั้ง</TooltipContent>
                    </Tooltip>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  )
}

function AreaTableRow({ row, label, expandable, expanded, onToggle, child }: {
  row: AreaRow; label: string; expandable?: boolean; expanded?: boolean; onToggle?: () => void; child?: boolean
}) {
  return (
    <TableRow className={cn(expandable && 'cursor-pointer', child && 'bg-muted/30 text-[13px]')} onClick={onToggle}>
      <TableCell className={cn('pl-4', child && 'pl-11 text-muted-foreground')}>
        <span className="flex items-center gap-1.5 font-bold">
          {expandable && <ChevronRight className={cn('size-4 text-muted-foreground transition-transform', expanded && 'rotate-90')} />}
          {label}
        </span>
      </TableCell>
      <TableCell className="num text-right font-bold">{n(row.visits)}</TableCell>
      <TableCell className="num text-right">{n(row.newSites)}</TableCell>
      <TableCell className="num text-right text-success-ink">{n(row.won)}</TableCell>
      <TableCell className="num text-right text-danger-ink">{n(row.lost)}</TableCell>
      <TableCell className="num text-right text-muted-foreground">{n(row.cancelled)}</TableCell>
      <TableCell className="num text-right">{n(row.following)}</TableCell>
      <TableCell className="num text-right">{row.overdue ? <span className="font-bold text-warning-ink">{row.overdue}</span> : '–'}</TableCell>
      <TableCell className="num text-right font-bold">{pct(row.winRate)}</TableCell>
      <TableCell className="pr-4"><OutcomeBar won={row.won} open={row.following} lost={row.lost} cancelled={row.cancelled} /></TableCell>
    </TableRow>
  )
}

/** แผนที่จุดแบบไม่ใช้ tile — ในระบบจริงแนะนำ Leaflet/MapLibre + tile ของจริง */
function SiteScatter({ sites: list }: { sites: Site[] }) {
  const W = 400, H = 340, pad = 16
  const lats = list.map((s) => s.lat), lngs = list.map((s) => s.lng)
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
  const x = (lng: number) => pad + ((lng - minLng) / (maxLng - minLng || 1)) * (W - pad * 2)
  const y = (lat: number) => H - pad - ((lat - minLat) / (maxLat - minLat || 1)) * (H - pad * 2)
  const groups = new Map<string, Site[]>()
  for (const s of list) groups.set(s.amphoe, [...(groups.get(s.amphoe) ?? []), s])
  const color: Record<string, string> = { won: 'var(--won)', lost: 'var(--lost)', following: 'var(--open)', cancelled: 'var(--cancel)' }
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg bg-muted/40" role="img" aria-label="แผนที่ตำแหน่งหน้างาน">
        {(() => {
          const placed: [number, number][] = []
          return [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([a, ss]) => {
            const cx = ss.reduce((t, s) => t + x(s.lng), 0) / ss.length
            const cy = Math.min(...ss.map((s) => y(s.lat))) - 10
            if (placed.some(([px, py]) => Math.abs(px - cx) < 70 && Math.abs(py - cy) < 14)) return null
            placed.push([cx, cy])
            return <text key={a} x={cx} y={cy} textAnchor="middle" className="fill-muted-foreground text-[10px] font-bold">{a}</text>
          })
        })()}
        {list.map((s) => (
          <circle key={s.id} cx={x(s.lng)} cy={y(s.lat)} r={4} fill={color[s.status]} stroke="var(--card)" strokeWidth={1.5}>
            <title>{`${s.customerName} · ต.${s.tambon} อ.${s.amphoe}`}</title>
          </circle>
        ))}
      </svg>
      <OutcomeLegend withCancel className="mt-3" />
    </div>
  )
}
