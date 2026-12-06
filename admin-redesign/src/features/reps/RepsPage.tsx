import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, MoreHorizontal, X } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { OutcomeBar, PageHeader, RepAvatar } from '@/components/shared'
import { pipeline, totals } from '@/lib/analytics'
import { addDays, repIndex, reps, today, type RepStatus } from '@/lib/data'
import { pct, thDate } from '@/lib/fmt'

const TABS: { id: RepStatus; label: string }[] = [
  { id: 'active', label: 'ใช้งาน' },
  { id: 'pending', label: 'รออนุมัติ' },
  { id: 'inactive', label: 'ปิดใช้งาน' },
]

export function RepsPage() {
  const [tab, setTab] = React.useState<RepStatus>('active')
  const navigate = useNavigate()
  const range = { from: addDays(today(), -59), to: today() }
  const list = reps.filter((r) => r.status === tab)

  return (
    <>
      <PageHeader title="เซลล์" description="เซลล์ลงทะเบียนเองผ่าน LIFF ครั้งแรก → แอดมินอนุมัติก่อนใช้งาน" />
      <div className="flex gap-1 border-b">
        {TABS.map((t) => {
          const c = reps.filter((r) => r.status === t.id).length
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id)}
              className={cn('-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm',
                tab === t.id ? 'border-foreground font-bold' : 'border-transparent text-muted-foreground hover:text-foreground')}>
              {t.label}
              <span className={cn('num rounded px-1.5 text-xs', t.id === 'pending' && c ? 'bg-warning-soft text-warning-ink' : 'bg-muted')}>{c}</span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((r) => {
          const t = totals({ range, repId: r.id, amphoe: null })
          const p = pipeline({ repId: r.id, amphoe: null })
          return (
            <Card key={r.id} className="gap-4 px-4">
              <div className="flex items-start gap-3">
                <RepAvatar name={r.nickname} index={repIndex(r.id)} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-bold">{r.nickname}</div>
                  <div className="truncate text-sm text-muted-foreground">LINE: {r.displayName}</div>
                  <div className="truncate text-xs text-muted-foreground">{r.areas.length ? r.areas.map((a) => `อ.${a}`).join(', ') : 'ยังไม่กำหนดพื้นที่'}</div>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="เพิ่มเติม"><MoreHorizontal /></Button>
              </div>

              {r.status === 'active' && (
                <>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[['วิ่งงาน 60 วัน', t.visits], ['ติดตามอยู่', p.following], ['ปิดได้', pct(t.winRate)]].map(([l, v]) => (
                      <div key={l as string} className="rounded-lg bg-muted/50 p-2">
                        <div className="num text-lg font-bold">{v}</div>
                        <div className="text-[11px] text-muted-foreground">{l}</div>
                      </div>
                    ))}
                  </div>
                  <OutcomeBar won={t.won} open={p.following} lost={t.lost} cancelled={t.cancelled} />
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>เริ่มงาน {thDate(r.joinedAt)}</span>
                    <Button variant="link" size="sm" className="h-auto p-0" onClick={() => navigate(`/performance/${r.id}`)}>ดูผลงาน</Button>
                  </div>
                </>
              )}
              {r.status === 'pending' && (
                <>
                  <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning-ink">ลงทะเบียนเมื่อ {thDate(r.joinedAt)} — ต้องกำหนดชื่อเล่นและพื้นที่ก่อนอนุมัติ</p>
                  <div className="flex gap-2">
                    <Button className="flex-1"><Check /> อนุมัติ</Button>
                    <Button variant="outline" className="flex-1"><X /> ปฏิเสธ</Button>
                  </div>
                </>
              )}
              {r.status === 'inactive' && (
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>ปิดใช้งานแล้ว — งานเดิมยังอยู่ในรายงานย้อนหลัง</span>
                  <Button variant="outline" size="sm">เปิดใช้งาน</Button>
                </div>
              )}
            </Card>
          )
        })}
      </div>
    </>
  )
}
