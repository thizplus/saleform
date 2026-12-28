import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, TrendingUp, TrendingDown } from 'lucide-react'
import { Cell, Pie, PieChart } from 'recharts'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader, Panel } from '@/components/shared'
import { FilterBar } from '@/components/shared/filter-bar'
import { ActivityChart } from '@/components/shared/charts/ActivityChart'
import { LostSummary } from '../components/LostSummary'
import { useSummary, useByRep, useTrend, useByArea, useLostReasons, useRecentActivity, useGroupReps } from '@/features/analytics'
import type { RecentActivityItem } from '@/features/analytics'
import { useFilters } from '@/lib/filters'
import { delta as calcDelta, n, pct, thRange } from '@/lib/fmt'

export function DashboardPage() {
  const f = useFilters()
  const navigate = useNavigate()
  const [bucket, setBucket] = React.useState<'day' | 'week'>('day')

  const { data: summary } = useSummary()
  const { data: reps } = useGroupReps()
  const { data: repRows } = useByRep()
  const { data: trend } = useTrend(bucket)
  const { data: areas } = useByArea()
  const { data: lostData } = useLostReasons()
  const { data: feed } = useRecentActivity()

  const repItems = React.useMemo(() => (reps ?? []).filter(r => r.status === 'active' && r.role !== 'admin' && !r.isAdmin).map(r => ({ value: r.id, label: r.nickname })), [reps])
  const amphoeItems = React.useMemo(() => [...new Set((areas ?? []).map(a => a.amphoe))], [areas])
  const sortedReps = React.useMemo(() => [...(repRows ?? [])].sort((a, b) => b.visits - a.visits).slice(0, 5), [repRows])

  const cur = summary
  const prev = summary?.previous

  if (!cur) {
    return (
      <>
        <PageHeader title="ภาพรวมทีมขาย"><FilterBar reps={repItems} amphoes={amphoeItems} /></PageHeader>
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
        </div>
      </>
    )
  }

  const totalClosed = cur.won + cur.lost + cur.cancelled

  return (
    <>
      <PageHeader title="ภาพรวมทีมขาย" description={`ข้อมูลช่วง ${thRange(f.range.from, f.range.to)} · เทียบกับช่วงก่อนหน้าเท่ากัน`}>
        <FilterBar reps={repItems} amphoes={amphoeItems} />
      </PageHeader>

      {/* ── KPI 4 ใบ ── */}
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCardNew
          label="วิ่งงานทั้งหมด"
          value={n(cur.visits)}
          unit="ครั้ง"
          delta={prev ? calcDelta(cur.visits, prev.visits) : undefined}
          hint={`งานใหม่ ${n(cur.newSites)} · ติดตาม ${n(cur.followUps)}`}
        />
        <KpiCardNew
          label="งานใหม่"
          value={n(cur.newSites)}
          unit="งาน"
          delta={prev ? calcDelta(cur.newSites, prev.newSites) : undefined}
          hint={`เฉลี่ย ${(cur.newSites / Math.max(1, Math.ceil((f.range.to.getTime() - f.range.from.getTime()) / 86400000))).toFixed(1)} งาน/วัน`}
        />
        <KpiCardNew
          label="อัตราปิดได้"
          value={cur.winRate != null ? `${cur.winRate}` : '–'}
          unit={cur.winRate != null ? '%' : undefined}
          delta={prev ? { value: cur.winRate - prev.winRate, suffix: ' จุด' } : undefined}
          hint={`จบได้ ${n(cur.won)} · จบที่อื่น ${n(cur.lost)}`}
        />
        <KpiCardNew
          label="ติดตามอยู่"
          value={n(cur.following)}
          unit="งาน"
          onClick={() => navigate('/follow-ups')}
          overdue={cur.overdue}
          hint={`มีงานเลยกำหนด ${n(cur.overdue)} งาน`}
        />
      </section>

      {/* ── กราฟการวิ่งงาน ── */}
      <Panel title="การวิ่งงาน" description={`รายงานต่อวัน · งานใหม่ ${n(cur.newSites)} · ติดตาม ${n(cur.followUps)}`}
        action={
          <div className="flex gap-1 rounded-lg border p-0.5">
            {(['7 วัน', '30 วัน', 'เดือนนี้'] as const).map((label, i) => {
              const val = i === 0 ? 'day' : 'week'
              return (
                <button key={label} onClick={() => setBucket(i === 0 ? 'day' : 'week')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${bucket === val ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>
                  {label}
                </button>
              )
            })}
          </div>
        }>
        {trend && <ActivityChart data={trend} />}
      </Panel>

      {/* ── 3 panels: Donut / เหตุผล / ผลงานเซลล์ ── */}
      <section className="grid gap-4 lg:grid-cols-3">
        {/* Donut ผลลัพธ์งานที่ปิด */}
        <Panel title="ผลลัพธ์งานที่ปิด" description="นับตามวันที่ปิดงาน">
          <div className="flex flex-col items-center gap-4">
            <div className="relative">
              <PieChart width={180} height={180}>
                <Pie data={[
                  { name: 'จบได้', value: cur.won },
                  { name: 'จบที่อื่น', value: cur.lost },
                  { name: 'ยกเลิก', value: cur.cancelled },
                ]} cx={90} cy={90} innerRadius={55} outerRadius={80} paddingAngle={2} dataKey="value">
                  <Cell fill="var(--primary)" />
                  <Cell fill="var(--destructive)" />
                  <Cell fill="#d4d4d4" />
                </Pie>
              </PieChart>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="num text-2xl font-bold">{cur.winRate ?? 0}%</span>
                <span className="text-xs text-muted-foreground">ปิดได้</span>
              </div>
            </div>
            <div className="flex gap-6 text-sm">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" /> จบได้ <b className="num">{cur.won}</b></span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-destructive" /> จบที่อื่น <b className="num">{cur.lost}</b></span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ backgroundColor: '#d4d4d4' }} /> ยกเลิก <b className="num">{cur.cancelled}</b></span>
            </div>
          </div>
        </Panel>

        {/* เหตุผลปิดไม่สำเร็จ */}
        <Panel title="เหตุผลปิดงานไม่สำเร็จ" description={lostData ? `${lostData.total} งานในช่วงนี้` : ''}
          action={<Button variant="ghost" size="sm" render={<Link to="/lost" />}>ดูทั้งหมด <ArrowRight /></Button>}>
          {lostData && <LostSummary data={lostData} />}
        </Panel>

        {/* ผลงานเซลล์ 5 อันดับ */}
        <Panel title="ผลงานเซลล์" description="เรียงตามจำนวนวิ่งงาน"
          action={<Button variant="ghost" size="sm" render={<Link to="/performance" />}>รายงานเต็ม <ArrowRight /></Button>}>
          <div className="space-y-2">
            {sortedReps.map((r, i) => {
              const maxVisits = sortedReps[0]?.visits || 1
              const barPct = Math.round((r.visits / maxVisits) * 100)
              return (
                <button key={r.repId} onClick={() => navigate(`/performance/${r.repId}`)}
                  className="w-full flex items-center gap-3 rounded-lg p-2 hover:bg-muted transition-colors text-left">
                  <span className="size-8 rounded-full bg-accent text-accent-foreground grid place-items-center text-xs font-bold shrink-0">
                    {r.nickname?.slice(0, 2) || '?'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium truncate">{r.nickname || r.displayName}</span>
                      <span className="num text-sm font-bold">{r.visits}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${barPct}%` }} />
                    </div>
                  </div>
                  <span className="num text-xs text-muted-foreground w-10 text-right">{r.winRate}%</span>
                </button>
              )
            })}
          </div>
        </Panel>
      </section>

      {/* ── Tabs: กิจกรรมล่าสุด ── */}
      <DashboardTabs
        feed={feed ?? []}
        overdue={cur.overdue}
        areaCount={(areas ?? []).length}
        navigate={navigate}
      />
    </>
  )
}

/** KPI Card แบบใหม่ — ไม่มี sparkline มี hint text */
/** Tab section ด้านล่าง — ตาม mockup: กิจกรรมล่าสุด / ต้องติดตาม / พื้นที่ */
function DashboardTabs({ feed, overdue, areaCount, navigate }: {
  feed: RecentActivityItem[]
  overdue: number
  areaCount: number
  navigate: (path: string) => void
}) {
  const [tab, setTab] = React.useState<'activity' | 'followups' | 'areas'>('activity')

  const tabs = [
    { id: 'activity' as const, label: 'กิจกรรมล่าสุด', badge: undefined },
    { id: 'followups' as const, label: 'ต้องติดตาม', badge: overdue, badgeClass: 'bg-primary text-primary-foreground' },
    { id: 'areas' as const, label: 'พื้นที่', badge: areaCount, badgeClass: 'bg-muted text-muted-foreground' },
  ]

  return (
    <Card>
      <CardContent className="p-0">
        {/* Tab bar */}
        <div className="flex items-center gap-6 border-b px-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative py-3 text-sm font-medium transition-colors ${
                tab === t.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {t.label}
                {t.badge != null && t.badge > 0 && (
                  <span className={`num text-xs px-1.5 py-0.5 rounded-full ${t.badgeClass}`}>{t.badge}</span>
                )}
              </span>
              {tab === t.id && (
                <span className="absolute bottom-0 inset-x-0 h-0.5 bg-primary rounded-full" />
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        {tab === 'activity' && (
          feed.length > 0 ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-xs text-muted-foreground">
                  <th className="py-2 px-4 text-left font-medium">หน้างาน</th>
                  <th className="py-2 px-3 text-left font-medium">เซลล์</th>
                  <th className="py-2 px-3 text-left font-medium">ประเภท</th>
                  <th className="py-2 px-3 text-left font-medium">ผล</th>
                  <th className="py-2 px-3 text-left font-medium">บันทึก</th>
                  <th className="py-2 px-4 text-right font-medium">เวลา</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {feed.slice(0, 8).map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/sites/${r.siteCode}`)}>
                    <td className="py-2.5 px-4">
                      <div className="font-medium">{r.note?.slice(0, 30) || '—'}</div>
                      <div className="text-xs text-muted-foreground num">#{r.siteCode}</div>
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground">{r.repName}</td>
                    <td className="py-2.5 px-3 text-muted-foreground">{r.reportType === 'new' ? 'งานใหม่' : 'ติดตาม'}</td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center h-5 px-2 rounded text-xs font-medium ${
                        r.status === 'won' ? 'status-success' :
                        r.status === 'lost' ? 'status-danger' :
                        r.status === 'following' ? 'status-following' :
                        'status-neutral'
                      }`}>
                        {r.status === 'won' ? 'จบได้' : r.status === 'lost' ? 'จบที่อื่น' : r.reportType === 'new' ? 'ใหม่' : 'ตามต่อ'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground max-w-[200px] truncate">{r.note || '—'}</td>
                    <td className="py-2.5 px-4 text-right text-muted-foreground num whitespace-nowrap">
                      {new Date(r.reportDate).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-center py-8 text-sm text-muted-foreground">ยังไม่มีกิจกรรม</p>
          )
        )}

        {tab === 'followups' && (
          <div className="text-center py-10 space-y-2">
            <p className="text-sm text-muted-foreground">มีงานเลยกำหนด <b className="num text-destructive">{overdue}</b> งาน</p>
            <Button variant="outline" size="sm" onClick={() => navigate('/follow-ups')}>ดูรายการ</Button>
          </div>
        )}

        {tab === 'areas' && (
          <div className="text-center py-10 space-y-2">
            <p className="text-sm text-muted-foreground">มี <b className="num">{areaCount}</b> พื้นที่</p>
            <Button variant="outline" size="sm" onClick={() => navigate('/areas')}>ดูรายการ</Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function KpiCardNew({ label, value, unit, delta, hint, onClick, overdue }: {
  label: string
  value: string
  unit?: string
  delta?: { value: number; suffix?: string }
  hint?: string
  onClick?: () => void
  overdue?: number
}) {
  const Tag = onClick ? 'button' : 'div'
  const isPositive = delta && delta.value > 0
  const isNegative = delta && delta.value < 0

  return (
    <Card className={onClick ? 'cursor-pointer hover:ring-1 hover:ring-primary/20 transition-all' : ''}>
      <CardContent className="p-4 space-y-1" onClick={onClick}>
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">{label}</span>
          {delta && (
            <span className={`flex items-center gap-0.5 text-xs font-medium ${isPositive ? 'text-success' : isNegative ? 'text-destructive' : 'text-muted-foreground'}`}>
              {isPositive ? <TrendingUp className="size-3" /> : isNegative ? <TrendingDown className="size-3" /> : null}
              {isPositive ? '+' : ''}{typeof delta.value === 'number' ? (Number.isInteger(delta.value) ? delta.value : delta.value.toFixed(1)) : delta.value}{delta.suffix || '%'}
            </span>
          )}
          {overdue != null && overdue > 0 && (
            <span className="text-xs font-bold text-destructive flex items-center gap-1">
              เลย {overdue}
            </span>
          )}
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="num text-3xl font-bold">{value}</span>
          {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
        </div>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}
