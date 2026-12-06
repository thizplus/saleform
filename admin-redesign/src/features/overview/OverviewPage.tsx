import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ArrowRight, Camera, CircleCheck, CircleX, FilePlus2, RefreshCw } from 'lucide-react'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  BarList, Delta, KpiCard, OutcomeBar, OutcomeLegend, PageHeader, Panel, RepAvatar, StatusBadge,
} from '@/components/shared'
import { FilterBar } from '@/components/shared/filter-bar'
import { byArea, byRep, daily, followUps, lostBreakdown, pipeline, previousRange, recentActivity, totals } from '@/lib/analytics'
import { repById, repIndex, siteById } from '@/lib/data'
import { useFilters } from '@/lib/filters'
import { keyLabel } from '@/lib/fmt'
import { delta, n, pct, relative, thDay, thRange } from '@/lib/fmt'

const activityConfig = {
  newSites: { label: 'งานใหม่', color: 'var(--chart-1)' },
  followUps: { label: 'ติดตาม', color: 'var(--chart-3)' },
} satisfies ChartConfig

const outcomeConfig = {
  won: { label: 'จบได้', color: 'var(--won)' },
  lost: { label: 'จบที่อื่น', color: 'var(--lost)' },
} satisfies ChartConfig

export function OverviewPage() {
  const f = useFilters()
  const navigate = useNavigate()
  const [bucket, setBucket] = React.useState<'day' | 'week'>('day')

  const cur = totals(f)
  const prev = totals(f, previousRange(f.range))
  const pipe = pipeline(f)
  const series = daily(f, bucket)
  const dailySeries = bucket === 'day' ? series : daily(f, 'day')
  const weekly = daily(f, 'week')
  const repsRows = byRep(f).sort((a, b) => b.visits - a.visits)
  const maxVisits = Math.max(...repsRows.map((r) => r.visits), 1)
  const lost = lostBreakdown(f)
  const areas = byArea(f).slice(0, 6)
  const dueAll = followUps(f).filter((x) => x.overdue >= 0)
  const due = [...dueAll.filter((x) => x.overdue === 0), ...dueAll.filter((x) => x.overdue > 0)].slice(0, 7)
  const feed = recentActivity(f, 8)

  return (
    <>
      <PageHeader title="ภาพรวมทีมขาย" description={`ข้อมูลช่วง ${thRange(f.range.from, f.range.to)} · เทียบกับช่วงก่อนหน้าเท่ากัน`}>
        <FilterBar />
      </PageHeader>

      {/* ---------------- KPI ---------------- */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="วิ่งงาน" value={n(cur.visits)} unit="ครั้ง" delta={delta(cur.visits, prev.visits)}
          spark={dailySeries.map((d) => d.visits)} info="จำนวนรายงานทั้งหมดในช่วง (งานใหม่ + ติดตาม)"
        />
        <KpiCard
          label="งานใหม่" value={n(cur.newSites)} unit="งาน" delta={delta(cur.newSites, prev.newSites)}
          spark={dailySeries.map((d) => d.newSites)}
        />
        <KpiCard
          label="จบได้" tone="won" value={n(cur.won)} unit="งาน" delta={delta(cur.won, prev.won)}
          spark={dailySeries.map((d) => d.won)} info="หน้างานที่ปิดเป็น 'จบได้' ภายในช่วงเวลา (นับตามวันที่ปิดงาน)"
        />
        <KpiCard
          label="จบที่อื่น" tone="lost" value={n(cur.lost)} unit="งาน" delta={delta(cur.lost, prev.lost)} deltaInverse
          spark={dailySeries.map((d) => d.lost)}
        />
        <KpiCard
          label="อัตราปิดได้" value={cur.winRate ?? '–'} unit={cur.winRate !== null ? '%' : undefined}
          info="จบได้ ÷ (จบได้ + จบที่อื่น)"
          hint={<span className="flex items-center gap-1.5">ช่วงก่อน {pct(prev.winRate)} {cur.winRate !== null && prev.winRate !== null && <Delta value={cur.winRate - prev.winRate} suffix=" จุด" />}</span>}
        />
        <KpiCard
          label="ติดตามอยู่" tone="warn" value={n(pipe.following)} unit="งาน" onClick={() => navigate('/follow-ups')}
          info="หน้างานที่ยังเปิดอยู่ตอนนี้ (ไม่ขึ้นกับช่วงเวลา)"
          hint={<span>วันนี้ <b className="num text-foreground">{pipe.dueToday}</b> · เลยกำหนด <b className="num text-warning-ink">{pipe.overdue}</b></span>}
        />
      </section>

      {/* ---------------- Activity + Outcome ---------------- */}
      <section className="grid gap-4 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="การวิ่งงาน"
          description="จำนวนรายงานต่อวัน แยกงานใหม่ / ติดตาม"
          action={
            <Tabs value={bucket} onValueChange={(v) => setBucket(v as 'day' | 'week')}>
              <TabsList>
                <TabsTrigger value="day" className="px-3">รายวัน</TabsTrigger>
                <TabsTrigger value="week" className="px-3">รายสัปดาห์</TabsTrigger>
              </TabsList>
            </Tabs>
          }
        >
          <ChartContainer config={activityConfig} className="aspect-auto h-[280px] w-full">
            <BarChart data={series} margin={{ left: -16, right: 4, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24}
                tickFormatter={keyLabel} />
              <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
              <ChartTooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
                content={<ChartTooltipContent labelFormatter={(_, p) => {
                  const d = p?.[0]?.payload?.date as Date | undefined
                  return d ? (bucket === 'week' ? `สัปดาห์ของ ${thDay(d)}` : thDay(d)) : ''
                }} />}
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="newSites" stackId="a" fill="var(--color-newSites)" radius={[0, 0, 0, 0]} maxBarSize={28} />
              <Bar dataKey="followUps" stackId="a" fill="var(--color-followUps)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ChartContainer>
        </Panel>

        <Panel title="ผลลัพธ์งานที่ปิดในช่วงนี้" info="นับหน้างานตามวันที่ปิดงาน">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-sm text-muted-foreground">อัตราปิดได้</div>
              <div className="num text-5xl font-bold tracking-tight">{pct(cur.winRate)}</div>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              ปิดแล้ว <b className="num text-foreground">{n(cur.won + cur.lost + cur.cancelled)}</b> งาน
              <div>เฉลี่ยปิดได้ใน <b className="num text-foreground">{cur.avgDaysToWin ?? '–'}</b> วัน</div>
            </div>
          </div>
          <OutcomeBar won={cur.won} open={0} lost={cur.lost} cancelled={cur.cancelled} className="mt-4 h-3" />
          <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
            {[
              ['จบได้', cur.won, 'bg-won'], ['จบที่อื่น', cur.lost, 'bg-lost'], ['ยกเลิก', cur.cancelled, 'bg-cancel'],
            ].map(([l, v, c]) => (
              <div key={l as string} className="rounded-lg bg-muted/50 p-2.5">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={`size-2 rounded-full ${c}`} />{l}</div>
                <div className="num mt-0.5 text-xl font-bold">{n(v as number)}</div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t pt-4">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-bold">งานที่ยังตามอยู่</span>
              <span className="num text-muted-foreground">{n(pipe.following)} งาน</span>
            </div>
            <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-full">
              <div className="bg-primary" style={{ width: `${(pipe.dueToday / Math.max(pipe.following, 1)) * 100}%` }} />
              <div className="bg-warning" style={{ width: `${(pipe.overdue / Math.max(pipe.following, 1)) * 100}%` }} />
              <div className="bg-muted" style={{ width: `${(pipe.upcoming / Math.max(pipe.following, 1)) * 100}%` }} />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />วันนี้ <b className="num text-foreground">{pipe.dueToday}</b></span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-warning" />เลยกำหนด <b className="num text-foreground">{pipe.overdue}</b></span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-muted ring-1 ring-border" />นัดล่วงหน้า <b className="num text-foreground">{pipe.upcoming}</b></span>
            </div>
          </div>
        </Panel>
      </section>

      {/* ---------------- Rep leaderboard + due list ---------------- */}
      <section className="grid gap-4 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="ผลงานเซลล์"
          description="เรียงตามจำนวนวิ่งงาน · คลิกเพื่อดูรายละเอียด"
          action={<Button variant="ghost" size="sm" render={<Link to="/performance" />}>ดูรายงานเต็ม <ArrowRight /></Button>}
          contentClassName="px-0"
        >
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">เซลล์</TableHead>
                <TableHead className="w-[28%]">วิ่งงาน</TableHead>
                <TableHead className="text-right">ใหม่</TableHead>
                <TableHead className="min-w-36">ผลลัพธ์ <OutcomeLegend className="mt-1 hidden font-normal 2xl:flex" /></TableHead>
                <TableHead className="text-right">ปิดได้</TableHead>
                <TableHead className="pr-4 text-right">เลยกำหนด</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {repsRows.map((r) => (
                <TableRow key={r.repId} className="cursor-pointer" onClick={() => navigate(`/performance/${r.repId}`)}>
                  <TableCell className="pl-4">
                    <div className="flex items-center gap-2.5">
                      <RepAvatar name={r.nickname} index={repIndex(r.repId)} />
                      <div className="min-w-0">
                        <div className="font-bold">{r.nickname}</div>
                        <div className="max-w-40 truncate text-xs text-muted-foreground">{r.areas.join(', ')}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-foreground" style={{ width: `${(r.visits / maxVisits) * 100}%` }} />
                      </div>
                      <span className="num w-9 text-right font-bold">{n(r.visits)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="num text-right">{n(r.newSites)}</TableCell>
                  <TableCell><OutcomeBar won={r.won} open={r.following} lost={r.lost} cancelled={r.cancelled} /></TableCell>
                  <TableCell className="num text-right font-bold">{pct(r.winRate)}</TableCell>
                  <TableCell className="pr-4 text-right">
                    {r.overdue > 0 ? <span className="num font-bold text-warning-ink">{r.overdue}</span> : <span className="text-muted-foreground">–</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>

        <Panel
          title="ต้องตามวันนี้ / เลยกำหนด"
          description={`${pipe.dueToday + pipe.overdue} งาน`}
          action={<Button variant="ghost" size="sm" render={<Link to="/follow-ups" />}>ทั้งหมด <ArrowRight /></Button>}
        >
          <ul className="-mx-2 divide-y">
            {due.map(({ site, overdue }) => (
              <li key={site.id}>
                <Link to={`/sites?code=${site.siteCode}`} className="flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-muted/50">
                  <RepAvatar name={repById.get(site.repId)!.nickname} index={repIndex(site.repId)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{site.customerName}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      <span className="num">#{site.siteCode}</span> · อ.{site.amphoe}
                    </div>
                  </div>
                  <StatusBadge status="following" overdue={overdue} />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </section>

      {/* ---------------- Won vs lost / reasons / areas ---------------- */}
      <section className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="จบได้ vs จบที่อื่น" description="รายสัปดาห์ (นับตามวันปิดงาน)">
          <ChartContainer config={outcomeConfig} className="aspect-auto h-[240px] w-full">
            <BarChart data={weekly} margin={{ left: -8, right: 4, top: 8 }} barGap={2}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8}
                tickFormatter={keyLabel} />
              <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
              <ChartTooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
                content={<ChartTooltipContent labelFormatter={(_, p) => {
                  const d = p?.[0]?.payload?.date as Date | undefined
                  return d ? `สัปดาห์ของ ${thDay(d)}` : ''
                }} />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="won" fill="var(--color-won)" radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar dataKey="lost" fill="var(--color-lost)" radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ChartContainer>
        </Panel>

        <Panel
          title="สาเหตุจบที่อื่น"
          description={`${lost.total} งาน`}
          action={<Button variant="ghost" size="sm" render={<Link to="/lost" />}>วิเคราะห์ <ArrowRight /></Button>}
        >
          <BarList data={lost.reasons} barClass="bg-lost/15" />
          {lost.competitors[0] && (
            <p className="mt-4 rounded-lg bg-muted/50 p-3 text-sm">
              ร้านที่ได้งานไปมากที่สุด: <b>{lost.competitors[0].name}</b> <span className="num text-muted-foreground">({lost.competitors[0].count} งาน)</span>
            </p>
          )}
        </Panel>

        <Panel
          className="lg:col-span-2 xl:col-span-1"
          title="พื้นที่ที่วิ่งงานมากสุด"
          action={<Button variant="ghost" size="sm" render={<Link to="/areas" />}>ทั้งหมด <ArrowRight /></Button>}
        >
          <ul className="space-y-3">
            {areas.map((a) => (
              <li key={a.amphoe} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold">อ.{a.amphoe}</span>
                  <span className="text-xs text-muted-foreground">
                    วิ่ง <b className="num text-foreground">{a.visits}</b> · ปิดได้ <b className="num text-foreground">{pct(a.winRate)}</b>
                  </span>
                </div>
                <OutcomeBar won={a.won} open={a.following} lost={a.lost} cancelled={a.cancelled} />
              </li>
            ))}
          </ul>
          <OutcomeLegend className="mt-4" />
        </Panel>
      </section>

      {/* ---------------- Feed ---------------- */}
      <Panel title="กิจกรรมล่าสุด" description="รายงานที่เซลล์ส่งเข้ามา (เหมือนในกลุ่ม LINE)" contentClassName="px-0">
        <ul className="divide-y">
          {feed.map((r) => {
            const s = siteById.get(r.siteId)!
            const rep = repById.get(r.repId)!
            const Icon = r.type === 'new' ? FilePlus2 : r.status === 'won' ? CircleCheck : r.status === 'lost' ? CircleX : RefreshCw
            return (
              <li key={r.id}>
                <Link to={`/sites?code=${s.siteCode}`} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/40">
                  <RepAvatar name={rep.nickname} index={repIndex(rep.id)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-sm">
                      <b>{rep.nickname}</b>
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <Icon className="size-3.5" />
                        {r.type === 'new' ? 'รายงานงานใหม่' : r.status === 'following' ? 'ติดตามงาน' : 'ปิดงาน'}
                      </span>
                      <span className="font-bold">{s.customerName}</span>
                      <span className="num text-xs text-muted-foreground">#{s.siteCode} · อ.{s.amphoe}</span>
                      {r.status !== 'following' && <StatusBadge status={r.status} />}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">{r.note}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
                    <span className="num">{relative(r.date)}</span>
                    {r.photos > 0 && <span className="flex items-center gap-1"><Camera className="size-3" /><span className="num">{r.photos}</span></span>}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </Panel>
    </>
  )
}
