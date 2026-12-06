import * as React from 'react'
import { cn } from 'cn'
import { TopBar } from '@/components/shared'
import { ME, useStore } from '@/lib/store'
import { activeReps, addDays, overdueDays, reports, today } from '@/lib/data'

const PERIODS = [
  { id: 'week', label: 'สัปดาห์นี้', from: () => addDays(today(), -((today().getDay() + 6) % 7)) },
  { id: 'month', label: 'เดือนนี้', from: () => new Date(today().getFullYear(), today().getMonth(), 1) },
  { id: '60d', label: '60 วัน', from: () => addDays(today(), -59) },
] as const

/** L10 — ผลงานของฉัน (ตรงกับ GET /liff/me/stats) */
export function MyStatsPage() {
  const { sites, reportsOf } = useStore()
  const [period, setPeriod] = React.useState<(typeof PERIODS)[number]['id']>('month')
  const from = PERIODS.find((p) => p.id === period)!.from()

  const stat = (repId: string) => {
    const rs = repId === ME.id
      ? sites.filter((s) => s.repId === ME.id).flatMap((s) => reportsOf(s.id))
      : reports.filter((r) => r.repId === repId)
    const inP = rs.filter((r) => r.date >= from && r.repId === repId)
    const closed = sites.filter((s) => s.repId === repId && s.closedAt && s.closedAt >= from)
    const won = closed.filter((s) => s.status === 'won').length
    const lost = closed.filter((s) => s.status === 'lost').length
    return { running: inP.length, newJobs: inP.filter((r) => r.type === 'new').length, won, lost }
  }
  const me = stat(ME.id)
  const team = activeReps.map((r) => stat(r.id))
  const avg = (k: 'running' | 'newJobs') => Math.round(team.reduce((s, t) => s + t[k], 0) / team.length)
  const teamWon = team.reduce((s, t) => s + t.won, 0), teamLost = team.reduce((s, t) => s + t.lost, 0)
  const rate = me.won + me.lost ? Math.round((me.won / (me.won + me.lost)) * 100) : null
  const teamRate = teamWon + teamLost ? Math.round((teamWon / (teamWon + teamLost)) * 100) : null
  const mine = sites.filter((s) => s.repId === ME.id)
  const following = mine.filter((s) => s.status === 'following')
  const overdue = following.filter((s) => (overdueDays(s) ?? 0) > 0).length
  const rank = [...team].map((t, i) => ({ i, v: t.running })).sort((a, b) => b.v - a.v).findIndex((x) => activeReps[x.i].id === ME.id) + 1

  return (
    <div className="min-h-full pb-8">
      <TopBar title="ผลงานของฉัน" />
      <div className="px-4 pt-3">
        <div className="grid grid-cols-3 rounded-xl bg-muted p-1">
          {PERIODS.map((p) => (
            <button key={p.id} type="button" onClick={() => setPeriod(p.id)}
              className={cn('h-9 rounded-lg text-sm', period === p.id ? 'bg-background font-bold shadow-sm' : 'text-muted-foreground')}>{p.label}</button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Tile label="วิ่งงาน" value={me.running} unit="ครั้ง" hint={`ทีมเฉลี่ย ${avg('running')} · อันดับ ${rank}/${activeReps.length}`} up={me.running >= avg('running')} />
          <Tile label="งานใหม่" value={me.newJobs} unit="งาน" hint={`ทีมเฉลี่ย ${avg('newJobs')}`} up={me.newJobs >= avg('newJobs')} />
          <Tile label="จบได้" value={me.won} unit="งาน" hint={`จาก ${me.won + me.lost} งานที่จบ`} dot="bg-won" />
          <Tile label="ปิดได้" value={rate ?? '–'} unit={rate !== null ? '%' : ''} hint={`ทั้งทีม ${teamRate ?? '–'}%`} up={rate !== null && teamRate !== null ? rate >= teamRate : undefined} />
        </div>

        <div className="mt-5 rounded-2xl border p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-bold">หน้างานของฉันทั้งหมด</span>
            <span className="num text-sm text-muted-foreground">{mine.length} งาน</span>
          </div>
          {(() => {
            const c = { won: mine.filter((s) => s.status === 'won').length, open: following.length, lost: mine.filter((s) => s.status === 'lost').length }
            const t = c.won + c.open + c.lost || 1
            return (
              <>
                <div className="mt-3 flex h-3 gap-[2px] overflow-hidden rounded-full">
                  <div className="bg-won" style={{ width: `${(c.won / t) * 100}%` }} />
                  <div className="bg-open" style={{ width: `${(c.open / t) * 100}%` }} />
                  <div className="bg-lost" style={{ width: `${(c.lost / t) * 100}%` }} />
                </div>
                <div className="mt-3 grid grid-cols-3 text-center">
                  {[['จบได้', c.won, 'bg-won'], ['ตามต่อ', c.open, 'bg-open'], ['จบที่อื่น', c.lost, 'bg-lost']].map(([l, v, d]) => (
                    <div key={l as string}>
                      <div className="num text-xl font-bold">{v}</div>
                      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground"><span className={`size-2 rounded-full ${d}`} />{l}</div>
                    </div>
                  ))}
                </div>
              </>
            )
          })()}
        </div>

        <div className={cn('mt-3 flex items-center justify-between rounded-2xl p-4', overdue ? 'bg-warning-soft' : 'bg-muted/70')}>
          <div>
            <div className="text-sm font-bold">{overdue ? 'มีงานเลยกำหนด' : 'ตามงานตรงนัดทุกงาน'}</div>
            <div className="text-xs text-muted-foreground">จากงานที่ตามอยู่ {following.length} งาน</div>
          </div>
          <span className={cn('num text-3xl font-black', overdue && 'text-warning-ink')}>{overdue}</span>
        </div>
      </div>
    </div>
  )
}

function Tile({ label, value, unit, hint, up, dot }: { label: string; value: React.ReactNode; unit: string; hint: string; up?: boolean; dot?: string }) {
  return (
    <div className="rounded-2xl bg-muted/70 p-3.5">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{dot && <span className={`size-2 rounded-full ${dot}`} />}{label}</div>
      <div className="mt-1 flex items-baseline gap-1"><span className="num text-3xl font-black">{value}</span><span className="text-xs text-muted-foreground">{unit}</span></div>
      <div className={cn('mt-1 text-xs', up === true ? 'text-success-ink' : up === false ? 'text-warning-ink' : 'text-muted-foreground')}>{hint}</div>
    </div>
  )
}
