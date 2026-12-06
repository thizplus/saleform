import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, XAxis, YAxis } from 'recharts'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { cn } from 'cn'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { OutcomeBar, OutcomeLegend, PageHeader, Panel, RepAvatar } from '@/components/shared'
import { FilterBar } from '@/components/shared/filter-bar'
import { byRep, daily, pipeline, totals, winRate, type RepRow } from '@/lib/analytics'
import { repIndex } from '@/lib/data'
import { useFilters } from '@/lib/filters'
import { n, pct, thDay, thRange } from '@/lib/fmt'

const METRICS = [
  { id: 'visits', label: 'วิ่งงาน', unit: 'ครั้ง' },
  { id: 'newSites', label: 'งานใหม่', unit: 'งาน' },
  { id: 'won', label: 'จบได้', unit: 'งาน' },
  { id: 'winRate', label: 'ปิดได้ %', unit: '%' },
] as const
type MetricId = (typeof METRICS)[number]['id']

type SortKey = keyof Pick<RepRow, 'visits' | 'newSites' | 'followUps' | 'won' | 'lost' | 'cancelled' | 'following' | 'winRate' | 'avgDaysToWin' | 'overdue'>
const COLS: { key: SortKey; label: string; hint?: string }[] = [
  { key: 'visits', label: 'วิ่งงาน' },
  { key: 'newSites', label: 'ใหม่' },
  { key: 'followUps', label: 'ติดตาม' },
  { key: 'won', label: 'จบได้' },
  { key: 'lost', label: 'จบที่อื่น' },
  { key: 'cancelled', label: 'ยกเลิก' },
  { key: 'following', label: 'ตามต่อ' },
  { key: 'winRate', label: 'ปิดได้' },
  { key: 'avgDaysToWin', label: 'วันปิดเฉลี่ย' },
  { key: 'overdue', label: 'เลยกำหนด' },
]

export function PerformancePage() {
  const f = useFilters()
  const navigate = useNavigate()
  const [metric, setMetric] = React.useState<MetricId>('visits')
  const [sort, setSort] = React.useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'visits', dir: -1 })

  const ff = { ...f, repId: null }
  const rows = byRep(ff)
  const team = totals(ff)
  const teamPipe = pipeline(ff)
  const m = METRICS.find((x) => x.id === metric)!
  const chartData = [...rows]
    .map((r) => ({ name: r.nickname, repId: r.repId, value: (r[metric] ?? 0) as number }))
    .sort((a, b) => b.value - a.value)
  const avg =
    metric === 'winRate'
      ? team.winRate ?? 0
      : Math.round((chartData.reduce((s, d) => s + d.value, 0) / Math.max(chartData.length, 1)) * 10) / 10

  const sorted = [...rows].sort((a, b) => ((a[sort.key] ?? -1) as number) > ((b[sort.key] ?? -1) as number) ? sort.dir : -sort.dir)

  // small multiples: วิ่งงานรายสัปดาห์ของแต่ละคน (แกน y เดียวกันทุกกราฟ)
  const weeklyByRep = rows.map((r) => ({ rep: r, series: daily({ ...ff, repId: r.repId }, 'week') }))
  const yMax = Math.max(1, ...weeklyByRep.flatMap((w) => w.series.map((p) => p.visits)))

  return (
    <>
      <PageHeader title="ผลงานเซลล์" description={`เปรียบเทียบเซลล์ทุกคน · ${thRange(f.range.from, f.range.to)}`}>
        <FilterBar showRep={false} />
      </PageHeader>

      <section className="grid gap-4 xl:grid-cols-5">
        <Panel
          className="xl:col-span-3"
          title={`เปรียบเทียบ: ${m.label}`}
          description={`เส้นประ = ${metric === 'winRate' ? 'อัตราของทั้งทีม' : 'ค่าเฉลี่ยต่อคน'} (${avg}${metric === 'winRate' ? '%' : ''})`}
          action={
            <Tabs value={metric} onValueChange={(v) => setMetric(v as MetricId)}>
              <TabsList>
                {METRICS.map((x) => <TabsTrigger key={x.id} value={x.id} className="px-2.5">{x.label}</TabsTrigger>)}
              </TabsList>
            </Tabs>
          }
        >
          <ChartContainer config={{ value: { label: m.label, color: 'var(--chart-1)' } } satisfies ChartConfig} className="aspect-auto h-[260px] w-full">
            <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 40 }}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} width={56} tick={{ fontSize: 13 }} />
              <XAxis type="number" hide domain={[0, metric === 'winRate' ? 100 : 'auto']} />
              <ChartTooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltipContent hideIndicator />} />
              <ReferenceLine x={avg} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
              <Bar
                dataKey="value" fill="var(--color-value)" radius={[0, 4, 4, 0]} maxBarSize={24} className="cursor-pointer"
                onClick={(d) => navigate(`/performance/${(d as unknown as { repId: string }).repId}`)}
              >
                <LabelList dataKey="value" position="right" className="num fill-foreground font-bold" fontSize={12}
                  formatter={(v) => `${v}${metric === 'winRate' ? '%' : ''}`} />
              </Bar>
            </BarChart>
          </ChartContainer>
        </Panel>

        <Panel className="xl:col-span-2" title="ภาพรวมทีม" description="รวมเซลล์ที่ใช้งานอยู่ทุกคน">
          <dl className="grid grid-cols-2 gap-3">
            {[
              ['วิ่งงาน', n(team.visits), 'ครั้ง'],
              ['งานใหม่', n(team.newSites), 'งาน'],
              ['จบได้', n(team.won), 'งาน'],
              ['จบที่อื่น', n(team.lost), 'งาน'],
              ['ปิดได้', pct(team.winRate), ''],
              ['วันปิดเฉลี่ย', team.avgDaysToWin ?? '–', 'วัน'],
            ].map(([l, v, u]) => (
              <div key={l as string} className="rounded-lg bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">{l}</dt>
                <dd className="mt-0.5"><span className="num text-2xl font-bold">{v}</span> <span className="text-xs text-muted-foreground">{u}</span></dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm"><span className="font-bold">สัดส่วนผลลัพธ์</span><span className="text-xs text-muted-foreground">ปิดในช่วงนี้ + ยังตามอยู่ <b className="num text-foreground">{teamPipe.following}</b></span></div>
            <OutcomeBar won={team.won} open={teamPipe.following} lost={team.lost} cancelled={team.cancelled} className="h-3" />
            <OutcomeLegend withCancel />
          </div>
        </Panel>
      </section>

      <Panel
        title="ตารางคะแนนเซลล์"
        description="คลิกหัวคอลัมน์เพื่อเรียง · คลิกแถวเพื่อดูรายบุคคล"
        info="จบได้/จบที่อื่น/ยกเลิก นับตามวันปิดงานในช่วงเวลา · ตามต่อ/เลยกำหนด คือสถานะปัจจุบัน"
        contentClassName="px-0"
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">เซลล์</TableHead>
              {COLS.map((c) => (
                <TableHead key={c.key} className="text-right">
                  <button
                    type="button"
                    onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? (s.dir === 1 ? -1 : 1) : -1 }))}
                    className={cn('inline-flex items-center gap-1 hover:text-foreground', sort.key === c.key && 'text-foreground')}
                  >
                    {c.label}
                    {sort.key === c.key ? (sort.dir === -1 ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />) : <ArrowUpDown className="size-3 opacity-40" />}
                  </button>
                </TableHead>
              ))}
              <TableHead className="min-w-36 pr-4">สัดส่วนผลลัพธ์</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((r) => (
              <TableRow key={r.repId} className="cursor-pointer" onClick={() => navigate(`/performance/${r.repId}`)}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-2.5">
                    <RepAvatar name={r.nickname} index={repIndex(r.repId)} />
                    <div>
                      <div className="font-bold">{r.nickname}</div>
                      <div className="text-xs text-muted-foreground">{r.areas.join(', ')}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="num text-right font-bold">{n(r.visits)}</TableCell>
                <TableCell className="num text-right">{n(r.newSites)}</TableCell>
                <TableCell className="num text-right">{n(r.followUps)}</TableCell>
                <TableCell className="num text-right text-success-ink">{n(r.won)}</TableCell>
                <TableCell className="num text-right text-danger-ink">{n(r.lost)}</TableCell>
                <TableCell className="num text-right text-muted-foreground">{n(r.cancelled)}</TableCell>
                <TableCell className="num text-right">{n(r.following)}</TableCell>
                <TableCell className="num text-right font-bold">{pct(r.winRate)}</TableCell>
                <TableCell className="num text-right">{r.avgDaysToWin ?? '–'}</TableCell>
                <TableCell className="text-right">
                  {r.overdue > 0 ? <span className="num rounded bg-warning-soft px-1.5 py-0.5 font-bold text-warning-ink">{r.overdue}</span> : <span className="text-muted-foreground">0</span>}
                </TableCell>
                <TableCell className="pr-4"><OutcomeBar won={r.won} open={r.following} lost={r.lost} cancelled={r.cancelled} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="font-bold">
              <TableCell className="pl-4">รวมทีม</TableCell>
              <TableCell className="num text-right">{n(team.visits)}</TableCell>
              <TableCell className="num text-right">{n(team.newSites)}</TableCell>
              <TableCell className="num text-right">{n(team.followUps)}</TableCell>
              <TableCell className="num text-right">{n(team.won)}</TableCell>
              <TableCell className="num text-right">{n(team.lost)}</TableCell>
              <TableCell className="num text-right">{n(team.cancelled)}</TableCell>
              <TableCell className="num text-right">{n(teamPipe.following)}</TableCell>
              <TableCell className="num text-right">{pct(winRate(team.won, team.lost))}</TableCell>
              <TableCell className="num text-right">{team.avgDaysToWin ?? '–'}</TableCell>
              <TableCell className="num text-right">{teamPipe.overdue}</TableCell>
              <TableCell className="pr-4" />
            </TableRow>
          </TableFooter>
        </Table>
      </Panel>

      <Panel title="แนวโน้มการวิ่งงานรายสัปดาห์" description="แกนตั้งเท่ากันทุกกราฟ เพื่อเทียบกันได้ตรง ๆ">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {weeklyByRep.map(({ rep, series }) => (
            <button
              key={rep.repId}
              type="button"
              onClick={() => navigate(`/performance/${rep.repId}`)}
              className="rounded-lg border p-3 text-left transition-colors hover:bg-muted/40"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-bold"><RepAvatar name={rep.nickname} index={repIndex(rep.repId)} size="sm" />{rep.nickname}</span>
                <span className="num text-sm font-bold">{n(rep.visits)}</span>
              </div>
              <ChartContainer config={{ visits: { label: 'วิ่งงาน', color: 'var(--chart-1)' } }} className="mt-2 aspect-auto h-20 w-full">
                <AreaChart data={series} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                  <YAxis hide domain={[0, yMax]} />
                  <XAxis dataKey="key" hide />
                  <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => {
                    const d = p?.[0]?.payload?.date as Date | undefined
                    return d ? `สัปดาห์ของ ${thDay(d)}` : ''
                  }} />} />
                  <Area dataKey="visits" type="monotone" stroke="var(--color-visits)" strokeWidth={2} fill="var(--color-visits)" fillOpacity={0.08} />
                </AreaChart>
              </ChartContainer>
            </button>
          ))}
        </div>
      </Panel>
    </>
  )
}
