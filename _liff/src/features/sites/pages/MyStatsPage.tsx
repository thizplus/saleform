import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AppBar, SegmentedTabs, Section } from '@/components/shared'
import { useAuthStore } from '@/stores/auth'
import { useMyStats } from '../hooks'

type Period = 'week' | 'month' | 'year'

const PERIOD_TABS = [
  { value: 'week', label: 'สัปดาห์นี้' },
  { value: 'month', label: 'เดือนนี้' },
  { value: 'year', label: 'ปีนี้' },
]

/** L10 — ผลงานของฉัน */
export function MyStatsPage() {
  const navigate = useNavigate()
  const profile = useAuthStore((s) => s.profile)
  const [period, setPeriod] = useState<Period>('month')
  const { data: stats, isLoading } = useMyStats(period)

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <AppBar
        title="ผลงานของฉัน"
        subtitle={profile?.area || undefined}
        onBack={() => window.history.length > 1 ? navigate(-1) : navigate('/')}
      />

      <div className="flex-1 flex flex-col gap-2 mt-2">
        {/* Period tabs */}
        <Section>
          <SegmentedTabs
            tabs={PERIOD_TABS}
            value={period}
            onChange={(v) => setPeriod(v as Period)}
          />
        </Section>

        {isLoading ? (
          <Section>
            <div className="grid grid-cols-2 gap-px border-b border-divider">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="p-4 animate-pulse">
                  <div className="h-3 bg-muted rounded w-12 mb-2" />
                  <div className="h-7 bg-muted rounded w-10" />
                </div>
              ))}
            </div>
          </Section>
        ) : stats ? (
          <>
            {/* Stats 2x2 grid — lines separate, no borders */}
            <Section>
              <div className="grid grid-cols-2">
                <StatCell label="วิ่งงาน" value={stats.running} sub={stats.teamAvgRunning != null ? `ทีมเฉลี่ย ${stats.teamAvgRunning}` : undefined} />
                <StatCell label="งานใหม่" value={stats.newJobs} sub={stats.teamAvgNewJobs != null ? `ทีมเฉลี่ย ${stats.teamAvgNewJobs}` : undefined} border="left" />
                <StatCell label="จบได้" value={stats.outcomes.won} sub={stats.completed > 0 ? `จาก ${stats.completed} งานที่จบ` : undefined} border="top" />
                <StatCell label="อัตราปิด" value={`${stats.closeRate}%`} sub={stats.teamCloseRate != null ? `ทีม ${stats.teamCloseRate}%` : undefined} border="both" />
              </div>
            </Section>

            {/* Outcome bar */}
            <Section title="ผลลัพธ์งาน">
              <OutcomeBar won={stats.outcomes.won} following={stats.outcomes.following} lost={stats.outcomes.lost} />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="inline-block size-2 rounded-full bg-success" />
                  จบได้ <span className="num font-bold">{stats.outcomes.won}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block size-2 rounded-full" style={{ backgroundColor: '#C8D1E0' }} />
                  ตามต่อ <span className="num font-bold">{stats.outcomes.following}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block size-2 rounded-full bg-destructive" />
                  จบที่อื่น <span className="num font-bold">{stats.outcomes.lost}</span>
                </span>
              </div>
            </Section>

            {/* On-time rate */}
            {stats.onTimeRate != null && (
              <Section>
                <div className="flex items-center gap-4">
                  {/* Ring */}
                  <div className="relative size-[68px] shrink-0">
                    <svg viewBox="0 0 68 68" className="size-full -rotate-90">
                      <circle cx="34" cy="34" r="28" fill="none" stroke="var(--border)" strokeWidth="6" />
                      <circle cx="34" cy="34" r="28" fill="none" stroke="var(--primary)" strokeWidth="6"
                        strokeDasharray={`${(stats.onTimeRate / 100) * 176} 176`} strokeLinecap="round" />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-sm num font-bold">{stats.onTimeRate}%</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">ติดตามตรงเวลา</p>
                    {stats.overdue > 0 && (
                      <span className="inline-flex items-center gap-1 mt-1 text-xs font-semibold text-destructive bg-destructive/10 rounded-[6px] px-2 py-0.5">
                        เลยกำหนด {stats.overdue} งาน
                      </span>
                    )}
                  </div>
                  {stats.overdue > 0 && (
                    <Button variant="outline" size="sm" onClick={() => navigate('/?tab=due_today')}>
                      ดูงาน
                    </Button>
                  )}
                </div>
              </Section>
            )}

            {/* Overdue warning (standalone) */}
            {stats.overdue > 0 && stats.onTimeRate == null && (
              <Section>
                <div className="flex items-center gap-2 rounded-[10px] bg-destructive/10 px-3 py-2.5">
                  <AlertTriangle className="size-4 text-destructive shrink-0" />
                  <p className="text-xs text-destructive font-bold">
                    เลยกำหนดอยู่ <span className="num">{stats.overdue}</span> งาน
                  </p>
                </div>
              </Section>
            )}
          </>
        ) : (
          <Section>
            <div className="text-center py-12">
              <p className="text-sm text-muted-foreground">ไม่มีข้อมูลผลงาน</p>
            </div>
          </Section>
        )}
      </div>
    </div>
  )
}

/** ช่องตัวเลขใน 2x2 grid — คั่นเส้น */
function StatCell({ label, value, sub, border }: {
  label: string; value: number | string; sub?: string
  border?: 'left' | 'top' | 'both'
}) {
  return (
    <div className={`p-4 ${
      border === 'left' ? 'border-l border-divider' :
      border === 'top' ? 'border-t border-divider' :
      border === 'both' ? 'border-l border-t border-divider' : ''
    }`}>
      <p className="text-[13px] text-muted-foreground mb-1">{label}</p>
      <p className="text-[28px] font-bold num leading-tight">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  )
}

/** แถบผลลัพธ์ — 3 ส่วน */
function OutcomeBar({ won, following, lost }: { won: number; following: number; lost: number }) {
  const total = won + following + lost
  if (total === 0) return <div className="h-3.5 bg-muted rounded-full" />

  return (
    <div className="h-3.5 rounded-full overflow-hidden flex">
      {won > 0 && <div className="bg-success h-full" style={{ width: `${(won / total) * 100}%` }} />}
      {following > 0 && <div className="h-full" style={{ width: `${(following / total) * 100}%`, backgroundColor: '#C8D1E0' }} />}
      {lost > 0 && <div className="bg-destructive h-full" style={{ width: `${(lost / total) * 100}%` }} />}
    </div>
  )
}
