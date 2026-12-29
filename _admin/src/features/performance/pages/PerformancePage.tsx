import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { OutcomeBar, PageHeader, Panel, RepAvatar } from '@/components/shared'
import { FilterBar } from '@/components/shared/filter-bar'
import { useByRep, useByArea, useReps, useActivity } from '@/features/analytics'
import { useTeamSummary } from '@/features/checkins/hooks'
import { n, pct } from '@/lib/fmt'
import type { RepAnalytics } from '@/features/analytics'

export function PerformancePage() {
  const navigate = useNavigate()
  const { data: reps } = useReps()
  const { data: repRows, isLoading } = useByRep()
  const { data: areas } = useByArea()
  const { data: teamCheckIn } = useTeamSummary('month')
  const { data: heatmapData } = useActivity()

  const [selectedRepId, setSelectedRepId] = React.useState<string | null>(null)

  const checkInMap = React.useMemo(() => {
    const map = new Map<string, { totalKm: number; checkInDays: number }>()
    if (teamCheckIn?.reps) {
      for (const r of teamCheckIn.reps) map.set(r.repId, { totalKm: r.totalKm, checkInDays: r.checkInDays })
    }
    return map
  }, [teamCheckIn])

  const amphoeItems = React.useMemo(() => [...new Set((areas ?? []).map((a) => a.amphoe))], [areas])
  const sorted = React.useMemo(() => [...(repRows ?? [])].sort((a, b) => b.visits - a.visits), [repRows])

  // เลือกเซลล์คนแรกเป็น default (หรือเมื่อเปลี่ยนกลุ่มแล้วคนเดิมไม่อยู่ในรายการ)
  React.useEffect(() => {
    if (sorted.length > 0 && !sorted.some((r) => r.repId === selectedRepId)) setSelectedRepId(sorted[0].repId)
  }, [sorted, selectedRepId])

  const selectedRep = sorted.find((r) => r.repId === selectedRepId)
  const maxVisits = sorted[0]?.visits || 1

  // รวมทีม
  const team = React.useMemo(() => {
    if (!sorted.length) return null
    return sorted.reduce((acc, r) => ({
      visits: acc.visits + r.visits,
      newSites: acc.newSites + r.newSites,
      followUps: acc.followUps + r.followUps,
      won: acc.won + r.won,
      lost: acc.lost + r.lost,
      following: acc.following + r.following,
      cancelled: acc.cancelled + (r.cancelled || 0),
      overdue: acc.overdue + r.overdue,
    }), { visits: 0, newSites: 0, followUps: 0, won: 0, lost: 0, following: 0, cancelled: 0, overdue: 0 })
  }, [sorted])

  const teamWinRate = team && (team.won + team.lost > 0) ? Math.round((team.won / (team.won + team.lost)) * 100) : 0
  const teamKm = React.useMemo(() => {
    let km = 0, days = 0
    checkInMap.forEach((v) => { km += v.totalKm; days += v.checkInDays })
    return { km, days }
  }, [checkInMap])

  if (isLoading) {
    return (
      <>
        <PageHeader title="ผลงานเซลล์" />
        <div className="space-y-4">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader title="ผลงานเซลล์" description="เปรียบเทียบผลงานรายคน">
        <FilterBar reps={[]} amphoes={amphoeItems} showRep={false} />
      </PageHeader>

      {/* ── 2 panels: กราฟแท่งแนวนอน + card รายบุคคล ── */}
      <section className="grid gap-4 lg:grid-cols-2">
        {/* กราฟแท่งแนวนอน */}
        <Panel title="การวิ่งงานรายคน" description="งานใหม่ + ติดตาม">
          <div className="space-y-3">
            {sorted.map((r) => (
              <button key={r.repId} className="w-full flex items-center gap-3 text-left hover:bg-muted/50 rounded-lg p-1 transition-colors"
                onClick={() => setSelectedRepId(r.repId)}>
                <span className="text-sm w-28 truncate">{r.nickname}</span>
                <div className="flex-1 flex h-5 rounded overflow-hidden bg-muted">
                  <div className="bg-chart-2 h-full" style={{ width: `${(r.newSites / maxVisits) * 100}%` }} />
                  <div className="bg-chart-1 h-full" style={{ width: `${(r.followUps / maxVisits) * 100}%` }} />
                </div>
                <span className="num text-sm font-bold w-8 text-right">{r.visits}</span>
              </button>
            ))}
            <div className="flex gap-4 text-xs text-muted-foreground pt-2">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded bg-chart-2" /> งานใหม่</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded bg-chart-1" /> ติดตาม</span>
            </div>
          </div>
        </Panel>

        {/* Card รายบุคคล */}
        <Panel
          title={selectedRep?.nickname || '—'}
          description={selectedRep?.area || ''}
          action={
            <Select items={sorted.map((r) => ({ value: r.repId, label: r.nickname }))} value={selectedRepId || ''} onValueChange={setSelectedRepId}>
              <SelectTrigger className="w-40 h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                {sorted.map((r) => <SelectItem key={r.repId} value={r.repId}>{r.nickname}</SelectItem>)}
              </SelectContent>
            </Select>
          }
        >
          {selectedRep && (
            <div className="space-y-4">
              {/* KPI 4 ตัว */}
              <div className="grid grid-cols-4 gap-3">
                {[
                  { label: 'วิ่งงาน', value: selectedRep.visits },
                  { label: 'งานใหม่', value: selectedRep.newSites },
                  { label: 'จบได้', value: selectedRep.won, color: 'text-success' },
                  { label: 'ปิดได้', value: `${selectedRep.winRate}%`, isText: true },
                ].map((kpi) => (
                  <div key={kpi.label} className="text-center rounded-lg border p-3">
                    <div className={`num text-xl font-bold ${kpi.color || ''}`}>{kpi.isText ? kpi.value : n(kpi.value as number)}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{kpi.label}</div>
                  </div>
                ))}
              </div>

              {/* Heatmap กิจกรรมรายวัน */}
              <div>
                <p className="text-sm font-medium mb-2">กิจกรรมรายวัน</p>
                {heatmapData && heatmapData.length > 0 ? (
                  <div className="grid grid-cols-7 gap-1">
                    {heatmapData.slice(-28).map((d) => {
                      const intensity = Math.min(d.count / 10, 1)
                      return (
                        <div key={d.date} title={`${d.date}: ${d.count}`}
                          className="aspect-square rounded-sm"
                          style={{ backgroundColor: d.count > 0 ? `color-mix(in srgb, var(--primary) ${Math.round(intensity * 100)}%, var(--muted))` : 'var(--muted)' }}
                        />
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">ไม่มีข้อมูล</p>
                )}
              </div>
            </div>
          )}
        </Panel>
      </section>

      {/* ── ตารางผลงาน ── */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent bg-muted/50">
                  <TableHead className="pl-4">เซลล์</TableHead>
                  <TableHead className="text-right">วิ่งงาน</TableHead>
                  <TableHead className="text-right">ใหม่</TableHead>
                  <TableHead className="text-right">ติดตาม</TableHead>
                  <TableHead className="min-w-36">ผลลัพธ์ (จบได้ / ตามต่อ / จบที่อื่น)</TableHead>
                  <TableHead className="text-right">ปิดได้</TableHead>
                  <TableHead className="text-right">เลยกำหนด</TableHead>
                  <TableHead className="text-right">เช็คอิน</TableHead>
                  <TableHead className="text-right pr-4">ระยะทาง</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((r, i) => {
                  const ci = checkInMap.get(r.repId)
                  return (
                    <TableRow key={r.repId} className="cursor-pointer" onClick={() => navigate(`/performance/${r.repId}`)}>
                      <TableCell className="pl-4">
                        <div className="flex items-center gap-2.5">
                          <RepAvatar name={r.nickname} index={i} />
                          <div>
                            <div className="font-bold text-sm">{r.nickname}</div>
                            <div className="text-xs text-muted-foreground truncate max-w-32">{r.area}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="num text-right font-bold">{n(r.visits)}</TableCell>
                      <TableCell className="num text-right">{n(r.newSites)}</TableCell>
                      <TableCell className="num text-right">{n(r.followUps)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <OutcomeBar won={r.won} open={r.following} lost={r.lost} cancelled={r.cancelled} />
                          <span className="num text-xs text-muted-foreground whitespace-nowrap">
                            {r.won} / {r.following} / {r.lost}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="num text-right font-bold">{pct(r.winRate)}</TableCell>
                      <TableCell className="text-right">
                        {r.overdue > 0 ? (
                          <span className="inline-flex items-center justify-center num text-xs font-bold text-white bg-destructive rounded-full size-6">{r.overdue}</span>
                        ) : <span className="text-muted-foreground">0</span>}
                      </TableCell>
                      <TableCell className="num text-right">{ci?.checkInDays ? `${ci.checkInDays} วัน` : '-'}</TableCell>
                      <TableCell className="num text-right pr-4">{ci?.totalKm ? `${n(ci.totalKm)} กม.` : '-'}</TableCell>
                    </TableRow>
                  )
                })}
                {/* แถวรวมทีม */}
                {team && (
                  <TableRow className="bg-muted/30 font-bold hover:bg-muted/50">
                    <TableCell className="pl-4">รวมทีม</TableCell>
                    <TableCell className="num text-right">{n(team.visits)}</TableCell>
                    <TableCell className="num text-right">{n(team.newSites)}</TableCell>
                    <TableCell className="num text-right">{n(team.followUps)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <OutcomeBar won={team.won} open={team.following} lost={team.lost} cancelled={team.cancelled} />
                        <span className="num text-xs text-muted-foreground whitespace-nowrap">{team.won} / {team.following} / {team.lost}</span>
                      </div>
                    </TableCell>
                    <TableCell className="num text-right">{teamWinRate}%</TableCell>
                    <TableCell className="text-right">
                      {team.overdue > 0 ? (
                        <span className="inline-flex items-center justify-center num text-xs font-bold text-white bg-destructive rounded-full size-6">{team.overdue}</span>
                      ) : <span>0</span>}
                    </TableCell>
                    <TableCell className="num text-right">{teamKm.days} วัน</TableCell>
                    <TableCell className="num text-right pr-4">{n(teamKm.km)} กม.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </>
  )
}
