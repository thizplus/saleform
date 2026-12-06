import * as React from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Ban, CircleCheck, CircleX, Loader2, RefreshCw } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { BottomBar, Chips, Field, PhotoPicker, Section, TopBar, useKeyboardOpen } from '@/components/shared'
import { DateChips } from '@/components/shared/date-chips'
import { OPTIONS, useStore } from '@/lib/store'
import { addDays, overdueDays, today, type SiteStatus } from '@/lib/data'
import { relDay, shortDay } from '@/lib/fmt'

const OUTCOMES: { value: SiteStatus; label: string; sub: string; icon: typeof RefreshCw; on: string }[] = [
  { value: 'following', label: 'ยังตามต่อ', sub: 'นัดครั้งถัดไป', icon: RefreshCw, on: 'border-primary bg-primary text-primary-foreground' },
  { value: 'won', label: 'จบได้', sub: 'ลูกค้าสั่งของ', icon: CircleCheck, on: 'border-success bg-success text-white' },
  { value: 'lost', label: 'จบที่อื่น', sub: 'ซื้อร้านอื่น', icon: CircleX, on: 'border-danger bg-danger text-white' },
  { value: 'cancelled', label: 'ยกเลิก', sub: 'ไม่มีงานแล้ว/ซ้ำ', icon: Ban, on: 'border-muted-foreground bg-muted-foreground text-white' },
]
const QUICK_NOTES = ['โทรตามแล้ว', 'เข้าหน้างาน', 'ส่งใบเสนอราคาแล้ว', 'ลูกค้ายังเทียบราคา', 'ช่างไม่อยู่', 'รอเจ้าของตัดสินใจ']

/** L9 — อัปเดตงาน: เลือกผลก่อน แล้วฟอร์มจะถามเฉพาะสิ่งที่จำเป็นของผลนั้น */
export function UpdatePage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const loc = useLocation() as { state?: { prefillNote?: string; prefillPhotos?: string[] } }
  const { getSite, addFollowUp } = useStore()
  const site = getSite(code)
  const kb = useKeyboardOpen()

  const [status, setStatus] = React.useState<SiteStatus | null>(null)
  const [next, setNext] = React.useState<Date | null>(addDays(today(), 7))
  const [stage, setStage] = React.useState<string | null>(site?.stage ?? null)
  const [reason, setReason] = React.useState<string | null>(null)
  const [competitor, setCompetitor] = React.useState<string | null>(null)
  const [note, setNote] = React.useState(loc.state?.prefillNote ?? '')
  const [photos, setPhotos] = React.useState<string[]>(loc.state?.prefillPhotos ?? [])
  const [sending, setSending] = React.useState(false)

  if (!site) return <><TopBar title="ไม่พบงาน" /><p className="p-6 text-center text-sm text-muted-foreground">ไม่พบหน้างาน #{code}</p></>

  const od = overdueDays(site)
  const missing = [
    !status && 'ผลการติดตาม',
    status === 'following' && !next && 'วันนัด',
    status === 'lost' && !reason && 'สาเหตุ',
  ].filter(Boolean) as string[]

  function submit() {
    if (missing.length || !status) return
    setSending(true)
    setTimeout(() => {
      addFollowUp(code, {
        status, stage: stage ?? site!.stage, note: note.trim() || OUTCOMES.find((o) => o.value === status)!.label,
        nextFollowUp: status === 'following' ? next : null, lostReason: status === 'lost' ? reason : null,
        competitor: status === 'lost' ? competitor : null, photos,
      })
      navigate('/success', { replace: true, state: { code, kind: 'follow_up' } })
    }, 900)
  }

  return (
    <div className="min-h-full pb-28">
      <TopBar title="อัปเดตงาน" />

      <div className="flex items-center gap-3 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{site.customerName}</div>
          <div className="text-xs text-muted-foreground">
            <span className="num">#{site.siteCode}</span> · ต.{site.tambon} · ครั้งที่ {site.reportCount + 1}
          </div>
        </div>
        {site.nextFollowUp && (
          <div className={cn('text-right text-xs', od && od > 0 ? 'text-warning-ink' : 'text-muted-foreground')}>
            นัดไว้ {shortDay(site.nextFollowUp)}<br /><b>{relDay(site.nextFollowUp)}</b>
          </div>
        )}
      </div>

      <Section title="ผลการติดตามครั้งนี้">
        <div className="grid grid-cols-2 gap-2.5">
          {OUTCOMES.map((o) => {
            const on = status === o.value
            return (
              <button key={o.value} type="button" onClick={() => setStatus(o.value)} aria-pressed={on}
                className={cn('flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors active:scale-[0.98]', on ? o.on : 'border-border')}>
                <o.icon className="size-6 shrink-0" />
                <div>
                  <div className="font-bold">{o.label}</div>
                  <div className={cn('text-xs', on ? 'opacity-80' : 'text-muted-foreground')}>{o.sub}</div>
                </div>
              </button>
            )
          })}
        </div>
      </Section>

      {status === 'following' && (
        <Section title="นัดครั้งถัดไป">
          <DateChips value={next} onChange={setNext} />
          <Field label="ขั้นตอนตอนนี้"><Chips options={OPTIONS.stages} value={stage} onChange={(v) => setStage(v as string | null)} size="sm" /></Field>
        </Section>
      )}

      {status === 'lost' && (
        <Section title="ทำไมจบที่อื่น">
          <Field label="สาเหตุ" required><Chips options={OPTIONS.lostReasons} value={reason} onChange={(v) => setReason(v as string | null)} /></Field>
          <Field label="ร้านที่ได้งานไป" hint="ถ้ารู้"><Chips options={OPTIONS.competitors} value={competitor} onChange={(v) => setCompetitor(v as string | null)} size="sm" /></Field>
        </Section>
      )}

      {status && (
        <Section title="บันทึก">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_NOTES.map((q) => (
              <button key={q} type="button" onClick={() => setNote((n) => (n ? `${n.replace(/\s+$/, '')} ${q}` : q))}
                className="h-8 rounded-full bg-muted px-3 text-sm active:bg-muted-foreground/20">+ {q}</button>
            ))}
          </div>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3}
            placeholder={status === 'won' ? 'เช่น สั่งเหล็กเส้น 3 ตัน ส่งพฤหัสนี้' : 'เล่าสั้น ๆ ว่าคุยอะไรไป'}
            className="w-full rounded-xl border px-3.5 py-3 text-base leading-relaxed outline-none focus:border-foreground" />
          <Field label="รูป" hint="ไม่บังคับ"><PhotoPicker photos={photos} onChange={setPhotos} max={4} /></Field>
        </Section>
      )}

      <BottomBar hidden={kb}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 text-xs">
            {missing.length ? <><span className="text-muted-foreground">เลือก</span> <b className="text-warning-ink">{missing.join(' · ')}</b></>
              : <span className="font-bold text-success-ink">พร้อมส่ง</span>}
          </div>
          <Button size="xl" className="min-w-36" disabled={!!missing.length || sending} onClick={submit}>
            {sending ? <><Loader2 className="animate-spin" /> กำลังส่ง…</> : 'ส่งอัปเดต'}
          </Button>
        </div>
      </BottomBar>
    </div>
  )
}
