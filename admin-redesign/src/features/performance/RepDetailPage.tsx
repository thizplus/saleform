import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BarList, Empty, KpiCard, OutcomeBar, OutcomeLegend, Panel, RepAvatar, StatusBadge } from '@/components/shared'
import { CalendarHeatmap } from '@/components/shared/heatmap'
import { AmphoeSelect, DateRangePicker } from '@/components/shared/filter-bar'
import { activity, byArea, byRep, daily, followUps, lostBreakdown, pipeline, totals } from '@/lib/analytics'
import { addDays, repById, repIndex, today } from '@/lib/data'
import { useFilters } from '@/lib/filters'
import { keyLabel } from '@/lib/fmt'
import { n, pct, thDate, thDay, thRange } from '@/lib/fmt'

const weeklyConfig = {
  newSites: { label: 'งานใหม่', color: 'var(--chart-1)' },
  followUps: { label: 'ติดตาม', color: 'var(--chart-3)' },
} satisfies ChartConfig

export function RepDetailPage() {
  const { repId = '' } = useParams()
  const navigate = useNavigate()
  const f = useFilters()
  const rep = repById.get(repId)
  if (!rep) return <Empty>ไม่พบเซลล์</Empty>

  const ff = { ...f, repId }
  const me = totals(ff)
  const pipe = pipeline(ff)
  const teamRows = byRep({ ...f, repId: null })
  const avg = (k: 'visits' | 'newSites' | 'won' | 'lost') =>
    Math.round((teamRows.reduce((s, r) => s + r[k], 0) / Math.max(teamRows.length, 1)) * 10) / 10
  const teamTotals = totals({ ...f, repId: null })
  const weekly = daily(ff, 'week')
  const heat = activity(repId, addDays(today(), -7 * 13), today())
  const areas = byArea(ff)
  const lost = lostBreakdown(ff)
  const open = followUps(ff).slice(0, 8)
  const rank = [...teamRows].sort((a, b) => b.visits - a.visits).findIndex((r) => r.repId === repId) + 1

  return (
    <>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/performance')} aria-label="กลับ"><ArrowLeft /></Button>
          <RepAvatar name={rep.nickname} index={repIndex(rep.id)} size="lg" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{rep.nickname}</h1>
            <p className="text-sm text-muted-foreground">
              {rep.displayName} · {rep.areas.map((a) => `อ.${a}`).join(', ')} · เริ่มงาน {thDate(rep.joinedAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AmphoeSelect value={f.amphoe} onChange={f.setAmphoe} />
          <DateRangePicker />
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="วิ่งงาน" value={n(me.visits)} unit="ครั้ง" hint={<>ทีมเฉลี่ย <b className="num">{avg('visits')}</b> · อันดับ <b className="num">{rank}</b>/{teamRows.length}</>} />
        <KpiCard label="งานใหม่" value={n(me.newSites)} unit="งาน" hint={<>ทีมเฉลี่ย <b className="num">{avg('newSites')}</b></>} />
        <KpiCard label="จบได้" tone="won" value={n(me.won)} unit="งาน" hint={<>ทีมเฉลี่ย <b className="num">{avg('won')}</b></>} />
        <KpiCard label="จบที่อื่น" tone="lost" value={n(me.lost)} unit="งาน" hint={<>ทีมเฉลี่ย <b className="num">{avg('lost')}</b></>} />
        <KpiCard label="ปิดได้" value={me.winRate ?? '–'} unit={me.winRate !== null ? '%' : undefined} hint={<>ทั้งทีม <b className="num">{pct(teamTotals.winRate)}</b></>} />
        <KpiCard label="ติดตามอยู่" tone="warn" value={n(pipe.following)} unit="งาน" hint={<>วันนี้ <b className="num">{pipe.dueToday}</b> · เลย <b className="num text-warning-ink">{pipe.overdue}</b></>} />
      </section>

      <section className="grid gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-3" title="ปฏิทินกิจกรรม" description="จำนวนรายงานต่อวัน ย้อนหลัง 13 สัปดาห์ — ช่องว่างคือวันที่ไม่ได้ออกงาน">
          <CalendarHeatmap counts={heat} />
        </Panel>
        <Panel className="xl:col-span-2" title="สัดส่วนผลลัพธ์">
          <div className="num text-4xl font-bold">{pct(me.winRate)}</div>
          <p className="text-sm text-muted-foreground">อัตราปิดได้ ช่วง {thRange(f.range.from, f.range.to)}</p>
          <OutcomeBar won={me.won} open={pipe.following} lost={me.lost} cancelled={me.cancelled} className="mt-4 h-3" />
          <OutcomeLegend withCancel className="mt-2" />
          <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-lg bg-muted/50 p-2.5"><div className="text-xs text-muted-foreground">วันปิดเฉลี่ย</div><div className="num text-lg font-bold">{me.avgDaysToWin ?? '–'} วัน</div></div>
            <div className="rounded-lg bg-muted/50 p-2.5"><div className="text-xs text-muted-foreground">ยกเลิก</div><div className="num text-lg font-bold">{me.cancelled}</div></div>
          </div>
        </Panel>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Panel title="วิ่งงานรายสัปดาห์">
          <ChartContainer config={weeklyConfig} className="aspect-auto h-[240px] w-full">
            <BarChart data={weekly} margin={{ left: -8, right: 4, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={keyLabel} />
              <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
              <ChartTooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="newSites" stackId="a" fill="var(--color-newSites)" maxBarSize={28} />
              <Bar dataKey="followUps" stackId="a" fill="var(--color-followUps)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ChartContainer>
        </Panel>

        <Panel title="สาเหตุที่จบที่อื่น" description={`${lost.total} งานในช่วงนี้`}>
          {lost.total ? <BarList data={lost.reasons} barClass="bg-lost/15" /> : <Empty>ไม่มีงานจบที่อื่นในช่วงนี้</Empty>}
        </Panel>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Panel title="ผลงานตามพื้นที่" contentClassName="px-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">อำเภอ</TableHead>
                <TableHead className="text-right">วิ่งงาน</TableHead>
                <TableHead className="text-right">จบได้</TableHead>
                <TableHead className="text-right">จบที่อื่น</TableHead>
                <TableHead className="text-right">ปิดได้</TableHead>
                <TableHead className="min-w-32 pr-4">ผลลัพธ์</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {areas.map((a) => (
                <TableRow key={a.amphoe}>
                  <TableCell className="pl-4 font-bold">อ.{a.amphoe}</TableCell>
                  <TableCell className="num text-right">{a.visits}</TableCell>
                  <TableCell className="num text-right">{a.won}</TableCell>
                  <TableCell className="num text-right">{a.lost}</TableCell>
                  <TableCell className="num text-right font-bold">{pct(a.winRate)}</TableCell>
                  <TableCell className="pr-4"><OutcomeBar won={a.won} open={a.following} lost={a.lost} cancelled={a.cancelled} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>

        <Panel
          title="งานที่ต้องตาม"
          description="เรียงจากเลยกำหนดนานสุด"
          action={<Button variant="ghost" size="sm" render={<Link to={`/sites?rep=${repId}&status=following`} />}>ดูทั้งหมด <ArrowRight /></Button>}
          contentClassName="px-0"
        >
          <ul className="divide-y">
            {open.map(({ site, overdue }) => (
              <li key={site.id}>
                <Link to={`/sites?code=${site.siteCode}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{site.customerName}</div>
                    <div className="truncate text-xs text-muted-foreground"><span className="num">#{site.siteCode}</span> · {site.stage} · อ.{site.amphoe}</div>
                  </div>
                  <span className="num hidden text-xs text-muted-foreground sm:block">นัด {thDay(site.nextFollowUp!)}</span>
                  <StatusBadge status="following" overdue={overdue} />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </section>
    </>
  )
}
