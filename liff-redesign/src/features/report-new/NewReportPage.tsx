import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Crosshair, Loader2, MapPin, RefreshCw } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { BottomBar, Chips, Field, PhotoPicker, Section, TopBar, useKeyboardOpen } from '@/components/shared'
import { DateChips } from '@/components/shared/date-chips'
import { ME, OPTIONS, checkDuplicate, guessArea, useStore, type DupMatch } from '@/lib/store'
import { addDays, today } from '@/lib/data'
import { phone as fmtPhone } from '@/lib/fmt'

type Gps = { state: 'locating' } | { state: 'ok'; lat: number; lng: number; acc: number; tambon: string; amphoe: string } | { state: 'error' }

const DRAFT_KEY = 'liff-redesign-draft'

/** L5 — รายงานงานใหม่: หน้าเดียว กรอกจากบนลงล่าง ทุกตัวเลือกเป็นปุ่มกด */
export function NewReportPage() {
  const navigate = useNavigate()
  const { sites, createSite } = useStore()
  const kb = useKeyboardOpen()

  // ---------- ตำแหน่ง (จำลอง: จุดแรกอยู่ใกล้งานเดิมของเรา เพื่อโชว์การเตือนงานซ้ำ)
  const demoSpots = React.useMemo(() => {
    const near = sites.find((s) => s.repId === ME.id && s.status === 'following') ?? sites[0]
    return [
      { lat: near.lat + 0.0003, lng: near.lng + 0.0002, acc: 12 },
      { lat: near.lat + 0.02, lng: near.lng - 0.025, acc: 8 },
    ]
  }, [sites])
  const [spot, setSpot] = React.useState(0)
  const [gps, setGps] = React.useState<Gps>({ state: 'locating' })
  const locate = React.useCallback((i: number) => {
    setGps({ state: 'locating' })
    const t = setTimeout(() => {
      const p = demoSpots[i]
      setGps({ state: 'ok', ...p, ...guessArea(sites, p.lat, p.lng) })
    }, 900)
    return () => clearTimeout(t)
  }, [demoSpots, sites])
  React.useEffect(() => locate(spot), [spot, locate])

  // ---------- ฟอร์ม
  const [photos, setPhotos] = React.useState<string[]>([])
  const [phone, setPhone] = React.useState('')
  const [name, setName] = React.useState('')
  const [contractor, setContractor] = React.useState('')
  const [noContact, setNoContact] = React.useState(false)
  const [stage, setStage] = React.useState<string | null>(null)
  const [dm, setDm] = React.useState<string | null>(null)
  const [ctype, setCtype] = React.useState<string | null>('ใหม่')
  const [note, setNote] = React.useState('')
  const [next, setNext] = React.useState<Date | null>(addDays(today(), 7))
  const [dismissed, setDismissed] = React.useState<string[]>([])
  const [sending, setSending] = React.useState(false)
  const [draftSaved, setDraftSaved] = React.useState(false)

  React.useEffect(() => {
    if (!note && !name && !phone) return
    const t = setTimeout(() => {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ note, name, phone, contractor })); setDraftSaved(true) } catch { /* ignore */ }
    }, 800)
    return () => clearTimeout(t)
  }, [note, name, phone, contractor])

  // ---------- ตรวจงานซ้ำ: GPS ทันทีที่ได้ตำแหน่ง + เบอร์เมื่อครบ 10 หลัก (ไม่ต้องมีเบอร์ก็เช็คได้)
  const digits = phone.replace(/\D/g, '')
  const dups = (gps.state === 'ok' || digits.length === 10)
    ? checkDuplicate(sites, { phone: digits, lat: gps.state === 'ok' ? gps.lat : null, lng: gps.state === 'ok' ? gps.lng : null })
        .filter((d) => !dismissed.includes(d.site.id))
    : []

  const contactOk = noContact || !!digits || !!name.trim() || !!contractor.trim()
  const missing = [
    gps.state !== 'ok' && 'ตำแหน่ง',
    photos.length === 0 && 'รูป',
    !contactOk && 'ผู้ติดต่อ',
    !next && 'วันนัด',
  ].filter(Boolean) as string[]

  function submit() {
    if (missing.length || gps.state !== 'ok') return
    setSending(true)
    setTimeout(() => {
      const site = createSite({
        lat: gps.lat, lng: gps.lng, tambon: gps.tambon, amphoe: gps.amphoe, phone: digits, customerName: name.trim(),
        contractorName: contractor.trim(), customerType: ctype ?? '', decisionMaker: dm ?? '', stage: stage ?? '',
        note: note.trim() || 'รายงานงานใหม่', nextFollowUp: next!, photos,
      })
      try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ }
      navigate('/success', { replace: true, state: { code: site.siteCode, kind: 'new' } })
    }, 1100)
  }

  return (
    <div className="min-h-full pb-28">
      <TopBar title="รายงานงานใหม่" right={draftSaved && <span className="pr-3 text-xs text-muted-foreground">บันทึกร่างแล้ว</span>} />

      {/* 1. ตำแหน่ง */}
      <Section title="ตำแหน่งหน้างาน" step={1} done={gps.state === 'ok'}>
        <div className={cn('flex items-center gap-3 rounded-2xl p-3', gps.state === 'ok' ? 'bg-muted/70' : 'border border-dashed')}>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-background">
            {gps.state === 'locating' ? <Loader2 className="size-5 animate-spin" /> : <MapPin className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            {gps.state === 'locating' && <><div className="text-sm font-bold">กำลังหาตำแหน่ง…</div><div className="text-xs text-muted-foreground">ยืนอยู่ที่หน้างานแล้วรอสักครู่</div></>}
            {gps.state === 'ok' && <>
              <div className="truncate text-sm font-bold">ต.{gps.tambon} อ.{gps.amphoe}</div>
              <div className="num text-xs text-muted-foreground">แม่นยำ ±{gps.acc} ม. · {gps.lat.toFixed(5)}, {gps.lng.toFixed(5)}</div>
            </>}
          </div>
          <button type="button" onClick={() => setSpot((s) => (s + 1) % demoSpots.length)} aria-label="หาตำแหน่งใหม่"
            className="grid size-10 place-items-center rounded-full active:bg-background">
            {gps.state === 'ok' ? <RefreshCw className="size-4" /> : <Crosshair className="size-4" />}
          </button>
        </div>

        {dups.length > 0 && <DuplicateCard matches={dups} onNotSame={() => setDismissed((d) => [...d, ...dups.map((x) => x.site.id)])}
          onUseExisting={(code) => navigate(`/sites/${code}/update`, { state: { prefillNote: note, prefillPhotos: photos } })} />}
      </Section>

      {/* 2. รูป */}
      <Section title="รูปหน้างาน" step={2} done={photos.length > 0}>
        <PhotoPicker photos={photos} onChange={setPhotos} />
        <p className="text-xs text-muted-foreground">ถ่ายให้เห็นตัวอาคาร/โครงสร้าง อย่างน้อย 1 รูป (สูงสุด 6)</p>
      </Section>

      {/* 3. ผู้ติดต่อ */}
      <Section title="ผู้ติดต่อ" step={3} done={contactOk}>
        <Chips options={[{ value: 'none', label: 'ยังไม่เจอใครที่หน้างาน' }]} value={noContact ? 'none' : null}
          onChange={(v) => setNoContact(v === 'none')} size="sm" />
        {!noContact && (
          <div className="space-y-3">
            <Field label="เบอร์โทร" hint="ไม่มีก็ส่งได้">
              <input inputMode="tel" autoComplete="off" value={phone} placeholder="0XX-XXX-XXXX"
                onChange={(e) => setPhone(fmtPhone(e.target.value.replace(/\D/g, '').slice(0, 10)))}
                className="num h-12 w-full rounded-xl border px-3.5 text-lg tracking-wide outline-none focus:border-foreground" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ชื่อลูกค้า">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น คุณสมชาย"
                  className="h-12 w-full rounded-xl border px-3.5 text-base outline-none focus:border-foreground" />
              </Field>
              <Field label="ชื่อช่าง">
                <input value={contractor} onChange={(e) => setContractor(e.target.value)} placeholder="เช่น ช่างแดง"
                  className="h-12 w-full rounded-xl border px-3.5 text-base outline-none focus:border-foreground" />
              </Field>
            </div>
          </div>
        )}
        {noContact && <p className="rounded-xl bg-muted/70 p-3 text-sm text-muted-foreground">ระบบใช้ตำแหน่ง GPS ตรวจงานซ้ำแทน ครั้งหน้าที่มาเจอใครค่อยเพิ่มเบอร์ตอนอัปเดตงาน</p>}
      </Section>

      {/* 4. ข้อมูลหน้างาน (ไม่บังคับ) */}
      <Section title="ข้อมูลหน้างาน" step={4} done={!!stage}>
        <Field label="ขั้นตอนก่อสร้าง"><Chips options={OPTIONS.stages} value={stage} onChange={(v) => setStage(v as string | null)} /></Field>
        <Field label="ใครเป็นคนตัดสินใจ"><Chips options={OPTIONS.decisionMakers} value={dm} onChange={(v) => setDm(v as string | null)} size="sm" /></Field>
        <Field label="ลูกค้า"><Chips options={OPTIONS.customerTypes.map((c) => ({ value: c, label: `ลูกค้า${c}` }))} value={ctype} onChange={(v) => setCtype(v as string | null)} size="sm" /></Field>
      </Section>

      {/* 5. รายละเอียด */}
      <Section title="รายละเอียด" step={5} done={!!note.trim()}>
        <div className="flex flex-wrap gap-1.5">
          {OPTIONS.products.map((p) => (
            <button key={p} type="button" onClick={() => setNote((n) => (n ? `${n.replace(/\s+$/, '')} ${p}` : `สนใจ${p}`))}
              className="h-8 rounded-full bg-muted px-3 text-sm active:bg-muted-foreground/20">+ {p}</button>
          ))}
        </div>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="เช่น บ้าน 2 ชั้น กำลังขึ้นโครง สนใจเหล็กเส้น DB12 ประมาณ 2 ตัน"
          className="w-full rounded-xl border px-3.5 py-3 text-base leading-relaxed outline-none focus:border-foreground" />
      </Section>

      {/* 6. วันนัด */}
      <Section title="นัดตามครั้งถัดไป" step={6} done={!!next}>
        <DateChips value={next} onChange={setNext} />
      </Section>

      <BottomBar hidden={kb}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 text-xs">
            {missing.length ? <><span className="text-muted-foreground">ยังขาด</span> <b className="text-warning-ink">{missing.join(' · ')}</b></>
              : <span className="font-bold text-success-ink">ครบแล้ว พร้อมส่ง</span>}
          </div>
          <Button size="xl" className="min-w-36" disabled={!!missing.length || sending} onClick={submit}>
            {sending ? <><Loader2 className="animate-spin" /> กำลังส่ง…</> : 'ส่งรายงาน'}
          </Button>
        </div>
      </BottomBar>
    </div>
  )
}

function DuplicateCard({ matches, onNotSame, onUseExisting }: { matches: DupMatch[]; onNotSame: () => void; onUseExisting: (code: string) => void }) {
  const navigate = useNavigate()
  return (
    <div className="space-y-3 rounded-2xl border border-warning/40 bg-warning-soft/60 p-3">
      <div className="flex items-start gap-2 text-sm">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-ink" />
        <div><b>อาจเป็นหน้างานเดิม</b> <span className="text-muted-foreground">มีงานที่ยังตามอยู่ {matches.length > 1 ? `${matches.length} งาน` : ''}ใกล้ ๆ ตรงนี้</span></div>
      </div>
      {matches.slice(0, 3).map((m) => (
        <div key={m.site.id} className="rounded-xl bg-background p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-bold">{m.site.customerName}</div>
              <div className="text-xs text-muted-foreground">
                <span className="num">#{m.site.siteCode}</span> · {m.reason === 'phone' ? 'เบอร์เดียวกัน' : `ห่าง ${m.distance} ม.`} · {m.isMine ? 'งานของฉัน' : `งานของ${m.ownerName}`}
              </div>
            </div>
          </div>
          {m.isMine ? (
            <Button className="mt-2.5 w-full" onClick={() => onUseExisting(m.site.siteCode)}>ใช่ งานนี้ — อัปเดตงานเดิมแทน</Button>
          ) : (
            <Button variant="outline" className="mt-2.5 w-full" onClick={() => navigate(`/sites/${m.site.siteCode}`)}>ดูงานของ{m.ownerName}</Button>
          )}
        </div>
      ))}
      <button type="button" onClick={onNotSame} className="w-full py-1 text-center text-sm font-bold underline underline-offset-4">ไม่ใช่ — เป็นหน้างานใหม่</button>
    </div>
  )
}
