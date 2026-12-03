import { useState, useEffect } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { ArrowLeft, CircleCheck, CircleX, CalendarClock, ChevronDown, Clock, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { getLiffContext, sendChatMessages } from '@/lib/liff-helpers'
import { addDays } from '@/lib/thai-date'
import { formatThaiDate } from '@/lib/format-th'
import { PhotoPicker } from '@/features/report-new/components/PhotoPicker'
import { ContactListEditor } from '@/features/report-new/components/ContactListEditor'
import { FollowUpDateChips } from '@/features/report-new/components/FollowUpDateChips'
import { useOptions, useUploadPhotos } from '@/features/report-new/hooks'
import { useSiteDetail } from '@/features/sites/hooks'
import { followUpService } from '@/features/sites/components/followUpService'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import type { ContactInput } from '@/features/report-new/types'

type FollowUpStatus = 'following' | 'won' | 'lost' | 'cancelled'

const STATUS_OPTIONS: { value: FollowUpStatus; label: string; icon: typeof CircleCheck; activeClass: string }[] = [
  { value: 'following', label: 'ตามต่อ', icon: CalendarClock, activeClass: 'bg-primary text-primary-foreground border-primary' },
  { value: 'won', label: 'ปิดงาน-สำเร็จ', icon: CircleCheck, activeClass: 'bg-success text-white border-success' },
  { value: 'lost', label: 'ปิดงาน-ไม่สำเร็จ', icon: CircleX, activeClass: 'bg-danger text-white border-danger' },
]

const QUICK_NOTES = ['โทรตามแล้ว', 'เข้าหน้างาน', 'ส่งใบเสนอราคาแล้ว', 'ลูกค้ายังเทียบราคา', 'ช่างไม่อยู่', 'รอเจ้าของตัดสินใจ']
const QUICK_PRODUCTS = ['เหล็กเส้น', 'เหล็กกล่อง', 'H-beam', 'เหล็กตัวซี', 'ไวร์เมช', 'เมทัลชีท']

/** L9 — อัปเดตงาน (Follow-up) — หน้าเต็ม */
export function UpdateSitePage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { data: site } = useSiteDetail(code || '')
  const { data: options } = useOptions()
  const uploadMutation = useUploadPhotos()

  // รับข้อมูลจาก L-04 (DuplicateDialog → "อัปเดตงานนี้แทน")
  const prefill = (location.state as { prefillNote?: string; prefillPhotos?: { file: File; preview: string }[] }) || {}

  const [status, setStatus] = useState<FollowUpStatus>('following')
  const [note, setNote] = useState(prefill.prefillNote || '')
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>(prefill.prefillPhotos || [])
  const [nextFollowUpDate, setNextFollowUpDate] = useState(addDays(7))
  const [stage, setStage] = useState('')
  const [jobType, setJobType] = useState('')
  const [jobTypeOther, setJobTypeOther] = useState('')
  const [jobDetail, setJobDetail] = useState('')
  const [productInterest, setProductInterest] = useState('')
  const [wonValue, setWonValue] = useState('')
  const [expectedOrder, setExpectedOrder] = useState('')
  const [lostReason, setLostReason] = useState('')
  const [competitor, setCompetitor] = useState('')
  const [contacts, setContacts] = useState<ContactInput[]>([])
  const [contactsLoaded, setContactsLoaded] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [progressSheetOpen, setProgressSheetOpen] = useState(false)
  const [noteSheetOpen, setNoteSheetOpen] = useState(false)
  const [detailSheetOpen, setDetailSheetOpen] = useState(false)
  const [kbOpen, setKbOpen] = useState(false)

  useEffect(() => {
    const typing = (el: EventTarget | null) =>
      el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'file'].includes(el.type))
    const onIn = (e: FocusEvent) => { if (typing(e.target)) setKbOpen(true) }
    let t: ReturnType<typeof setTimeout>
    const onOut = () => { clearTimeout(t); t = setTimeout(() => setKbOpen(typing(document.activeElement)), 120) }
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => { clearTimeout(t); document.removeEventListener('focusin', onIn); document.removeEventListener('focusout', onOut) }
  }, [])

  // Pre-fill contacts จาก site detail
  useEffect(() => {
    if (site?.contacts && !contactsLoaded) {
      const mapped: ContactInput[] = site.contacts.map((c) => ({
        name: c.name || '',
        phone: c.phone || '',
        contactType: c.contactType || '',
        authority: c.authority || '',
        role: c.role || '',
      }))
      setContacts(mapped.length > 0 ? mapped : [{ name: '', phone: '', contactType: '', authority: '', role: '' }])
      setContactsLoaded(true)
    }
  }, [site, contactsLoaded])

  const stages = options?.stages || ['เริ่มก่อสร้าง', 'กำลังสร้าง', 'ใกล้เสร็จ', 'รอตัดสินใจ', 'เสนอราคาแล้ว', 'อื่นๆ']
  const jobTypes = options?.jobTypes || ['สำรวจหน้างาน', 'เสนอราคา', 'วัดหน้างาน', 'ส่งของ', 'เก็บเงิน', 'อื่นๆ']
  const products = options?.products || QUICK_PRODUCTS
  const lostReasons = options?.closeReasons || ['มาช้าไปสั่งแผ่นไปแล้ว', 'ราคาสู้คู่แข่งไม่ได้', 'ไม่พบผู้มีอำนาจตัดสินใจ', 'อื่นๆ']
  const competitors = options?.competitors || ['กระทิง', 'เหล็กสยาม', 'อื่นๆ']

  // report ล่าสุดสำหรับแสดงข้อความครั้งก่อน
  const lastReport = site?.reports?.[0] || null

  // แยก note เป็น ความคืบหน้า vs สินค้าที่สนใจ
  function splitNote(fullNote: string) {
    const marker = 'สินค้าที่สนใจ:'
    const idx = fullNote.indexOf(marker)
    if (idx === -1) return { progress: fullNote, product: '' }
    return {
      progress: fullNote.slice(0, idx).trim(),
      product: fullNote.slice(idx + marker.length).trim(),
    }
  }

  const canSubmit = note.trim().length > 0
    && (status !== 'following' || nextFollowUpDate)
    && (status !== 'lost' || lostReason)

  async function handleSubmit() {
    if (!canSubmit || !code) return
    setSubmitting(true)

    try {
      // อัปโหลดรูป
      let photoIds: string[] = []
      if (photos.length > 0) {
        const uploadResult = await uploadMutation.mutateAsync(photos.map((p) => p.file))
        photoIds = uploadResult.files.map((f) => f.id)
      }

      // สร้าง follow-up + backend push เข้ากลุ่ม
      const liffCtx = getLiffContext()
      const groupId = liffCtx?.groupId || liffCtx?.roomId || ''

      // กรอง contacts ที่มีข้อมูลจริง
      const validContacts = contacts.filter((c) => c.name.trim() || c.phone.trim())

      // รวม note + สินค้าที่สนใจ
      const fullNote = [note, productInterest ? `สินค้าที่สนใจ: ${productInterest}` : ''].filter(Boolean).join('\n')

      const result = await followUpService.createFollowUp(code, {
        note: fullNote,
        status,
        nextFollowUpDate: status === 'following' ? nextFollowUpDate : undefined,
        lostReason: status === 'lost' ? lostReason : '',
        competitor: status === 'lost' ? competitor : '',
        stage,
        jobType: jobType || undefined,
        jobTypeOther: jobType === 'อื่นๆ' ? jobTypeOther : undefined,
        jobDetail: jobDetail || undefined,
        closeStatus: status === 'won' ? 'success' : status === 'lost' ? 'failed' : undefined,
        closeAmount: status === 'won' && wonValue ? parseFloat(wonValue) : undefined,
        closeReason: status === 'lost' ? lostReason : undefined,
        expectedOrderDate: status === 'won' ? 'สั่งเลย' : expectedOrder || undefined,
        photoIds,
        groupId,
        contacts: validContacts.length > 0 ? validContacts : undefined,
      })

      let sent = result.messageSent
      if (!sent && result.chatMessages?.length) {
        sent = await sendChatMessages(result.chatMessages)
      }
      if (sent) toast.success('ส่งเข้ากลุ่มแล้ว')

      navigate(`/success?code=${code}&name=${encodeURIComponent(site?.customerName || '')}&sent=${sent}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background border-b px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/')} className="p-1" aria-label="กลับ">
            <ArrowLeft className="size-5" />
          </button>
          <div>
            <h1 className="text-base font-bold">อัปเดต <span className="num">#{code}</span></h1>
            {site && <p className="text-sm text-muted-foreground">{site.customerName}</p>}
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6 pb-32">
        {/* ประวัติครั้งก่อน — Collapsible */}
        {site?.reports && site.reports.length > 0 && (
          <section className="rounded-xl border bg-muted/30">
            <button
              type="button"
              onClick={() => setHistoryOpen(!historyOpen)}
              className="w-full flex items-center justify-between px-3 py-2.5 text-sm"
            >
              <span className="flex items-center gap-1.5 font-bold">
                <Clock className="size-4 text-muted-foreground" />
                ประวัติครั้งก่อน ({site.reports.length})
              </span>
              <ChevronDown className={`size-4 text-muted-foreground transition-transform ${historyOpen ? 'rotate-180' : ''}`} />
            </button>
            {historyOpen && (
              <div className="border-t px-3 py-2 space-y-3 max-h-60 overflow-y-auto">
                {site.reports.map((r) => (
                  <div key={r.id} className="space-y-1 pb-2 border-b last:border-b-0 last:pb-0">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="num font-medium">{formatThaiDate(r.reportDate)}</span>
                      <span>·</span>
                      <span>{r.repName}</span>
                      <span>·</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        r.reportType === 'new' ? 'bg-primary text-primary-foreground' :
                        r.status === 'won' ? 'bg-success text-white' :
                        r.status === 'lost' ? 'bg-danger text-white' :
                        'bg-muted text-foreground'
                      }`}>
                        {r.reportType === 'new' ? 'ใหม่' : r.status === 'won' ? 'ปิดสำเร็จ' : r.status === 'lost' ? 'ปิดไม่สำเร็จ' : 'ติดตาม'}
                      </span>
                    </div>
                    {r.stage && <p className="text-xs text-muted-foreground">ขั้นตอน: {r.stage}</p>}
                    {r.jobType && <p className="text-xs text-muted-foreground">งาน: {r.jobType === 'อื่นๆ' && r.jobTypeOther ? r.jobTypeOther : r.jobType}</p>}
                    {r.note && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">สินค้า/ความคืบหน้า:</p>
                        <p className="text-sm whitespace-pre-wrap">{r.note}</p>
                      </div>
                    )}
                    {r.jobDetail && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">รายละเอียดหน้างาน:</p>
                        <p className="text-sm whitespace-pre-wrap">{r.jobDetail}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Segmented status */}
        <section className="space-y-2">
          <Label className="text-sm font-bold">ผลการติดตาม *</Label>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-muted">
            {STATUS_OPTIONS.map((opt) => {
              const Icon = opt.icon
              const isActive = status === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatus(opt.value)}
                  className={`flex flex-col items-center gap-0.5 py-2 rounded-lg text-xs font-bold border transition-colors ${
                    isActive ? opt.activeClass : 'border-transparent text-muted-foreground'
                  }`}
                >
                  <Icon className="size-4" />
                  {opt.label}
                </button>
              )
            })}
          </div>
        </section>

        {/* ความคืบหน้า */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="note" className="text-sm font-bold">ความคืบหน้า *</Label>
            {site?.reports?.some((r) => r.reportType === 'follow_up' && r.note) && (
              <button type="button" onClick={() => setProgressSheetOpen(true)}
                className="flex items-center gap-1 text-xs text-primary font-medium">
                <FileText className="size-3" />
                ดูครั้งก่อน
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_NOTES.map((q) => (
              <button key={q} type="button" onClick={() => setNote((n) => n ? `${n.trimEnd()} ${q}` : q)}
                className="h-7 px-2.5 rounded-full bg-muted text-xs active:bg-muted-foreground/20">+ {q}</button>
            ))}
          </div>
          <Textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="ความคืบหน้า..."
            rows={4}
            className="text-base"
          />
        </section>

        {/* สินค้าที่สนใจ — ซ่อนเมื่อปิดงานไม่สำเร็จ */}
        {status !== 'lost' && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-bold">สินค้าที่สนใจ</Label>
            {site?.reports?.some((r) => r.note) && (
              <button type="button" onClick={() => setNoteSheetOpen(true)}
                className="flex items-center gap-1 text-xs text-primary font-medium">
                <FileText className="size-3" />
                ดูครั้งก่อน
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {products.map((p) => (
              <button key={p} type="button"
                onClick={() => setProductInterest((v) => v ? `${v.trimEnd()} ${p}` : `สนใจ${p}`)}
                className="h-7 px-2.5 rounded-full bg-muted text-xs active:bg-muted-foreground/20">+ {p}</button>
            ))}
          </div>
          <Textarea
            value={productInterest}
            onChange={(e) => setProductInterest(e.target.value)}
            placeholder="สินค้าที่ลูกค้าสนใจ..."
            rows={2}
            className="text-base"
          />
        </section>
        )}

        {/* ผู้ติดต่อ — แสดง/แก้ไขได้ */}
        <section className="space-y-2">
          <Label className="text-sm font-bold">ผู้ติดต่อ</Label>
          <ContactListEditor contacts={contacts} onChange={setContacts} />
        </section>

        {/* ตัวเลือกงานอื่นๆ — ซ่อนเมื่อปิดงานไม่สำเร็จ */}
        {status !== 'lost' && (
        <section className="space-y-2">
          <Label className="text-sm font-bold">ตัวเลือกงานอื่นๆ</Label>
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
            {jobTypes.map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => { setJobType(jobType === j ? '' : j); if (j !== 'อื่นๆ') setJobTypeOther('') }}
                className={`shrink-0 h-10 px-4 rounded-full text-sm font-bold border transition-colors ${
                  jobType === j
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-foreground border-input hover:bg-muted'
                }`}
              >
                {j}
              </button>
            ))}
          </div>
          {jobType === 'อื่นๆ' && (
            <Input
              value={jobTypeOther}
              onChange={(e) => setJobTypeOther(e.target.value)}
              placeholder="ระบุงานอื่นๆ..."
              className="h-10 text-base mt-1.5"
            />
          )}
        </section>
        )}

        {/* รายละเอียดหน้างาน — แสดงเสมอ */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-bold">รายละเอียดหน้างาน</Label>
            {site?.reports?.some((r) => r.jobDetail) && (
              <button type="button" onClick={() => setDetailSheetOpen(true)}
                className="flex items-center gap-1 text-xs text-primary font-medium">
                <FileText className="size-3" />
                ดูครั้งก่อน
              </button>
            )}
          </div>
          <Textarea
            value={jobDetail}
            onChange={(e) => setJobDetail(e.target.value)}
            placeholder="รายละเอียดสิ่งที่พบ / คุยกับลูกค้า..."
            rows={3}
            className="text-base"
          />
        </section>

        {/* รูปเพิ่มเติม */}
        <section className="space-y-2">
          <Label className="text-sm font-bold">รูปเพิ่มเติม</Label>
          <PhotoPicker photos={photos} onChange={setPhotos} />
        </section>

        {/* ── ฟิลด์ตามสถานะ ── */}

        {/* ตามต่อ */}
        {status === 'following' && (
          <>
            <section className="space-y-2">
              <Label className="text-sm font-bold">ขั้นตอนตอนนี้</Label>
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
                {stages.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStage(stage === s ? '' : s)}
                    className={`shrink-0 h-10 px-4 rounded-full text-sm font-bold border transition-colors ${
                      stage === s
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-foreground border-input hover:bg-muted'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <Label className="text-sm font-bold">ตามต่อครั้งถัดไป *</Label>
              <FollowUpDateChips value={nextFollowUpDate} onChange={setNextFollowUpDate} />
            </section>

            {/* คาดว่าจะสั่งของ */}
            <section className="space-y-2">
              <Label className="text-sm font-bold">คาดว่าจะสั่งของ</Label>
              <div className="flex gap-2 flex-wrap">
                {['ไม่ทราบ', 'ภายใน 2 สัปดาห์', 'ภายในเดือน', 'สั่งเลย'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setExpectedOrder(expectedOrder === opt ? '' : opt)}
                    className={`shrink-0 h-10 px-4 rounded-full text-sm font-bold border transition-colors ${
                      expectedOrder === opt
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-foreground border-input hover:bg-muted'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {/* ปิดงาน-สำเร็จ — คาดว่าจะสั่ง = "สั่งเลย" */}
        {status === 'won' && (
          <section className="space-y-2">
            <Label className="text-sm font-bold">คาดว่าจะสั่งของ</Label>
            <p className="text-sm font-bold text-primary">สั่งเลย</p>
          </section>
        )}

        {/* จบได้ */}
        {status === 'won' && (
          <section className="space-y-2">
            <Label htmlFor="wonValue" className="text-sm font-bold">มูลค่าโดยประมาณ (บาท)</Label>
            <input
              id="wonValue"
              type="text"
              inputMode="decimal"
              value={wonValue}
              onChange={(e) => setWonValue(e.target.value.replace(/[^\d.]/g, ''))}
              placeholder="เช่น 50000.50"
              className="w-full h-12 rounded-lg border border-input bg-background px-3 text-base num"
            />
          </section>
        )}

        {/* จบที่อื่น */}
        {status === 'lost' && (
          <>
            <section className="space-y-2">
              <Label className="text-sm font-bold">เหตุผลปิดงานไม่สำเร็จ *</Label>
              <div className="flex gap-2 flex-wrap">
                {lostReasons.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setLostReason(lostReason === r ? '' : r)}
                    className={`shrink-0 h-10 px-4 rounded-full text-sm font-bold border transition-colors ${
                      lostReason === r
                        ? 'bg-danger text-white border-danger'
                        : 'bg-background text-foreground border-input hover:bg-muted'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <Label className="text-sm font-bold">จบที่ร้าน</Label>
              <div className="flex gap-2 flex-wrap">
                {competitors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCompetitor(competitor === c ? '' : c)}
                    className={`shrink-0 h-10 px-4 rounded-full text-sm font-bold border transition-colors ${
                      competitor === c
                        ? 'bg-danger text-white border-danger'
                        : 'bg-background text-foreground border-input hover:bg-muted'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Bottom Sheet — ความคืบหน้า ครั้งก่อน (เฉพาะ follow-up) */}
      <Drawer open={progressSheetOpen} onOpenChange={setProgressSheetOpen}>
        <DrawerContent>
          <DrawerHeader className="border-b px-4 py-3">
            <DrawerTitle className="text-base font-bold">ความคืบหน้า ครั้งก่อน</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 py-3 space-y-4 overflow-y-auto max-h-[60vh]">
            {site?.reports?.filter((r) => r.reportType === 'follow_up' && r.note).map((r) => {
              const { progress } = splitNote(r.note)
              if (!progress) return null
              return (
                <div key={r.id} className="space-y-1 pb-3 border-b last:border-b-0 last:pb-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="num font-medium">{formatThaiDate(r.reportDate)}</span>
                    <span>·</span>
                    <span>{r.repName}</span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{progress}</p>
                </div>
              )
            })}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Bottom Sheet — สินค้าที่สนใจ ครั้งก่อน */}
      <Drawer open={noteSheetOpen} onOpenChange={setNoteSheetOpen}>
        <DrawerContent>
          <DrawerHeader className="border-b px-4 py-3">
            <DrawerTitle className="text-base font-bold">สินค้าที่สนใจ ครั้งก่อน</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 py-3 space-y-4 overflow-y-auto max-h-[60vh]">
            {site?.reports?.filter((r) => r.note).map((r) => {
              // งานใหม่: note ทั้งหมดเป็นสินค้า, follow-up: แยกส่วนสินค้าออก
              const productText = r.reportType === 'new' ? r.note : splitNote(r.note).product
              if (!productText) return null
              return (
                <div key={r.id} className="space-y-1 pb-3 border-b last:border-b-0 last:pb-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="num font-medium">{formatThaiDate(r.reportDate)}</span>
                    <span>·</span>
                    <span>{r.repName}</span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{productText}</p>
                </div>
              )
            })}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Bottom Sheet — รายละเอียดหน้างาน ครั้งก่อน */}
      <Drawer open={detailSheetOpen} onOpenChange={setDetailSheetOpen}>
        <DrawerContent>
          <DrawerHeader className="border-b px-4 py-3">
            <DrawerTitle className="text-base font-bold">รายละเอียดหน้างาน ครั้งก่อน</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 py-3 space-y-4 overflow-y-auto max-h-[60vh]">
            {site?.reports?.filter((r) => r.jobDetail).map((r) => (
              <div key={r.id} className="space-y-1 pb-3 border-b last:border-b-0 last:pb-0">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="num font-medium">{formatThaiDate(r.reportDate)}</span>
                  <span>·</span>
                  <span>{r.repName}</span>
                </div>
                <p className="text-sm whitespace-pre-wrap">{r.jobDetail}</p>
              </div>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Sticky submit — ซ่อนเมื่อแป้นพิมพ์เปิด */}
      <div className={`fixed bottom-0 inset-x-0 bg-background/95 backdrop-blur border-t px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] transition-transform duration-200 ${kbOpen ? 'translate-y-full' : ''}`}>
        <Button
          onClick={handleSubmit}
          disabled={submitting || !canSubmit}
          size="xl"
          className="w-full"
        >
          {submitting ? 'กำลังบันทึก...' : 'บันทึกและส่งเข้ากลุ่ม'}
        </Button>
      </div>
    </div>
  )
}
