import { useState, useEffect } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { CircleCheck, CircleX, CalendarClock, ChevronDown, Clock, FileText } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { AppBar, BottomBar, ChoiceChip, Section } from '@/components/shared'
import { getLiffContext, sendChatMessages } from '@/lib/liff-helpers'
import { addDays } from '@/lib/thai-date'
import { formatThaiDate } from '@/lib/format-th'
import { PhotoPicker } from '@/features/report-new/components/PhotoPicker'
import { ContactListEditor } from '@/features/report-new/components/ContactListEditor'
import { FollowUpDateChips } from '@/features/report-new/components/FollowUpDateChips'
import { useOptions, useUploadPhotos } from '@/features/report-new/hooks'
import { siteKeys, useSiteDetail } from '@/features/sites/hooks'
import { useAuthStore } from '@/stores/auth'
import { followUpService } from '@/features/sites/components/followUpService'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import type { ContactInput } from '@/features/report-new/types'

type FollowUpStatus = 'following' | 'won' | 'lost' | 'cancelled'

const STATUS_OPTIONS: { value: FollowUpStatus; label: string; icon: typeof CircleCheck; color: string }[] = [
  { value: 'following', label: 'ตามต่อ', icon: CalendarClock, color: 'text-primary border-primary' },
  { value: 'won', label: 'ปิดสำเร็จ', icon: CircleCheck, color: 'text-success border-success' },
  { value: 'lost', label: 'ปิดไม่สำเร็จ', icon: CircleX, color: 'text-destructive border-destructive' },
]

const QUICK_NOTES = ['โทรตามแล้ว', 'เข้าหน้างาน', 'ส่งใบเสนอราคาแล้ว', 'ลูกค้ายังเทียบราคา', 'ช่างไม่อยู่', 'รอเจ้าของตัดสินใจ']
const QUICK_PRODUCTS = ['เหล็กเส้น', 'เหล็กกล่อง', 'H-beam', 'เหล็กตัวซี', 'ไวร์เมช', 'เมทัลชีท']

/** L9 — อัปเดตงาน (Follow-up) — แอดมินใช้หน้าเดียวกัน แต่เลือกได้ว่าจะส่งการ์ดเข้ากลุ่มไหม */
export function UpdateSitePage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { data: site } = useSiteDetail(code || '')
  const { data: options } = useOptions()
  const uploadMutation = useUploadPhotos()
  const queryClient = useQueryClient()
  const isAdmin = useAuthStore((s) => s.profile?.isAdmin) ?? false
  const chatType = getLiffContext()?.type
  const inGroupChat = chatType === 'group' || chatType === 'room'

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
  const [sendToGroup, setSendToGroup] = useState(!isAdmin)
  const [submitting, setSubmitting] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [progressSheetOpen, setProgressSheetOpen] = useState(false)
  const [noteSheetOpen, setNoteSheetOpen] = useState(false)
  const [detailSheetOpen, setDetailSheetOpen] = useState(false)

  useEffect(() => {
    if (site?.contacts && !contactsLoaded) {
      const mapped: ContactInput[] = site.contacts.map((c) => ({
        name: c.name || '', phone: c.phone || '', contactType: c.contactType || '', authority: c.authority || '', role: c.role || '',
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

  const canSubmit = note.trim().length > 0
    && (status !== 'following' || nextFollowUpDate)
    && (status !== 'lost' || lostReason)

  async function handleSubmit() {
    if (!canSubmit || !code) return
    setSubmitting(true)
    try {
      let photoIds: string[] = []
      if (photos.length > 0) {
        const uploadResult = await uploadMutation.mutateAsync(photos.map((p) => p.file))
        photoIds = uploadResult.files.map((f) => f.id)
      }
      const liffCtx = getLiffContext()
      const groupId = liffCtx?.groupId || liffCtx?.roomId || ''
      const validContacts = contacts.filter((c) => c.name.trim() || c.phone.trim())

      const result = await followUpService.createFollowUp(code, {
        note, productInterest: productInterest || undefined, status,
        nextFollowUpDate: status === 'following' ? nextFollowUpDate : undefined,
        lostReason: status === 'lost' ? lostReason : '', competitor: status === 'lost' ? competitor : '',
        stage, jobType: jobType || undefined, jobTypeOther: jobType === 'อื่นๆ' ? jobTypeOther : undefined,
        jobDetail: jobDetail || undefined,
        closeStatus: status === 'won' ? 'success' : status === 'lost' ? 'failed' : undefined,
        closeAmount: status === 'won' && wonValue ? parseFloat(wonValue) : undefined,
        closeReason: status === 'lost' ? lostReason : undefined,
        expectedOrderDate: status === 'won' ? 'สั่งเลย' : expectedOrder || undefined,
        photoIds, groupId, contacts: validContacts.length > 0 ? validContacts : undefined,
      })

      queryClient.invalidateQueries({ queryKey: siteKeys.all })

      let sent = result.messageSent
      if (!sent && sendToGroup && result.chatMessages?.length) { sent = await sendChatMessages(result.chatMessages) }
      if (isAdmin) {
        if (sendToGroup && !sent) toast.warning('บันทึกแล้ว แต่ส่งเข้ากลุ่มไม่ได้')
        else toast.success(sent ? 'บันทึกและส่งเข้ากลุ่มแล้ว' : 'บันทึกเรียบร้อยแล้ว')
        // กลับหน้างานเดิม เพื่อไปงานถัดไปต่อได้เลย
        if (window.history.state?.idx > 0) navigate(-1)
        else navigate(`/sites/${code}`, { replace: true })
        return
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
    <div className="min-h-dvh bg-background flex flex-col pb-20">
      <AppBar
        title={site?.customerName || 'อัปเดต'}
        subtitle={`อัปเดต #${code}`}
        onBack={() => window.history.length > 1 ? navigate(-1) : navigate('/')}
      />

      <div className="flex-1 flex flex-col gap-2 mt-2">
        {/* ประวัติครั้งก่อน */}
        {site?.reports && site.reports.length > 0 && (
          <Section>
            <button
              type="button"
              onClick={() => setHistoryOpen(!historyOpen)}
              className="w-full flex items-center justify-between py-1 text-sm"
            >
              <span className="flex items-center gap-1.5 font-semibold">
                <Clock className="size-4 text-muted-foreground" />
                ประวัติครั้งก่อน ({site.reports.length})
              </span>
              <ChevronDown className={`size-4 text-muted-foreground transition-transform ${historyOpen ? 'rotate-180' : ''}`} />
            </button>
            {historyOpen && (
              <div className="space-y-3 max-h-60 overflow-y-auto pt-2 border-t border-divider">
                {site.reports.map((r) => (
                  <div key={r.id} className="space-y-1 pb-2 border-b border-divider last:border-b-0 last:pb-0">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="num font-medium">{formatThaiDate(r.reportDate)}</span>
                      <span>·</span>
                      <span>{r.repName}{r.recordedBy && ` (บันทึกโดย ${r.recordedBy})`}</span>
                      <span className={`px-1.5 py-0.5 rounded-[6px] text-[10px] font-bold text-white ${
                        r.reportType === 'new' ? 'bg-primary' :
                        r.status === 'won' ? 'bg-success' :
                        r.status === 'lost' ? 'bg-destructive' : 'bg-muted-foreground'
                      }`}>
                        {r.reportType === 'new' ? 'ใหม่' : r.status === 'won' ? 'ปิดสำเร็จ' : r.status === 'lost' ? 'ปิดไม่สำเร็จ' : 'ติดตาม'}
                      </span>
                    </div>
                    {r.stage && <p className="text-xs text-muted-foreground">ขั้นตอน: {r.stage}</p>}
                    {r.note && <p className="text-sm whitespace-pre-wrap">{r.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </Section>
        )}

        {/* ผลการติดตาม — 3 ปุ่ม 64px */}
        <Section title="ผลการติดตาม *">
          <div className="grid grid-cols-3 gap-2">
            {STATUS_OPTIONS.map((opt) => {
              const Icon = opt.icon
              const isActive = status === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatus(opt.value)}
                  className={`flex flex-col items-center justify-center gap-1 h-16 rounded-[10px] border-2 text-sm font-semibold transition-colors bg-white ${
                    isActive ? opt.color : 'border-border text-muted-foreground'
                  }`}
                >
                  <Icon className="size-5" />
                  <span className="text-xs">{opt.label}</span>
                </button>
              )
            })}
          </div>
        </Section>

        {/* ความคืบหน้า */}
        <Section>
          <div className="flex items-center justify-between">
            <Label htmlFor="note" className="text-base font-semibold">ความคืบหน้า *</Label>
            {site?.reports?.some((r) => r.reportType === 'follow_up' && r.note) && (
              <button type="button" onClick={() => setProgressSheetOpen(true)}
                className="flex items-center gap-1 text-xs text-primary font-medium">
                <FileText className="size-3" /> ดูครั้งก่อน
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_NOTES.map((q) => (
              <button key={q} type="button" onClick={() => setNote((n) => n ? `${n.trimEnd()} ${q}` : q)}
                className="h-9 px-3 rounded-[10px] bg-muted text-xs active:bg-muted-foreground/20">+ {q}</button>
            ))}
          </div>
          <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="ความคืบหน้า..." rows={4} className="text-base" />
        </Section>

        {/* สินค้าที่สนใจ */}
        {status !== 'lost' && (
          <Section>
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">สินค้าที่สนใจ</Label>
              {site?.reports?.some((r) => r.note) && (
                <button type="button" onClick={() => setNoteSheetOpen(true)}
                  className="flex items-center gap-1 text-xs text-primary font-medium">
                  <FileText className="size-3" /> ดูครั้งก่อน
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {products.map((p) => (
                <button key={p} type="button"
                  onClick={() => setProductInterest((v) => v ? `${v.trimEnd()} ${p}` : `สนใจ${p}`)}
                  className="h-9 px-3 rounded-[10px] bg-muted text-xs active:bg-muted-foreground/20">+ {p}</button>
              ))}
            </div>
            <Textarea value={productInterest} onChange={(e) => setProductInterest(e.target.value)}
              placeholder="สินค้าที่ลูกค้าสนใจ..." rows={2} className="text-base" />
          </Section>
        )}

        {/* ผู้ติดต่อ */}
        <Section title="ผู้ติดต่อ">
          <ContactListEditor contacts={contacts} onChange={setContacts} />
        </Section>

        {/* ตัวเลือกงาน */}
        {status !== 'lost' && (
          <Section title="ตัวเลือกงาน">
            <div className="flex gap-2 flex-wrap">
              {jobTypes.map((j) => (
                <ChoiceChip key={j} selected={jobType === j}
                  onClick={() => { setJobType(jobType === j ? '' : j); if (j !== 'อื่นๆ') setJobTypeOther('') }}>
                  {j}
                </ChoiceChip>
              ))}
            </div>
            {jobType === 'อื่นๆ' && (
              <Input value={jobTypeOther} onChange={(e) => setJobTypeOther(e.target.value)}
                placeholder="ระบุงานอื่นๆ..." className="h-12 text-base mt-1.5" />
            )}
          </Section>
        )}

        {/* รายละเอียดหน้างาน */}
        <Section>
          <div className="flex items-center justify-between">
            <Label className="text-base font-semibold">รายละเอียดหน้างาน</Label>
            {site?.reports?.some((r) => r.jobDetail) && (
              <button type="button" onClick={() => setDetailSheetOpen(true)}
                className="flex items-center gap-1 text-xs text-primary font-medium">
                <FileText className="size-3" /> ดูครั้งก่อน
              </button>
            )}
          </div>
          <Textarea value={jobDetail} onChange={(e) => setJobDetail(e.target.value)}
            placeholder="รายละเอียดสิ่งที่พบ / คุยกับลูกค้า..." rows={3} className="text-base" />
        </Section>

        {/* รูปเพิ่มเติม */}
        <Section title="รูปเพิ่มเติม">
          <PhotoPicker photos={photos} onChange={setPhotos} />
        </Section>

        {/* ── ฟิลด์ตามสถานะ ── */}

        {status === 'following' && (
          <>
            <Section title="ขั้นตอนตอนนี้">
              <div className="flex gap-2 flex-wrap">
                {stages.map((s) => (
                  <ChoiceChip key={s} selected={stage === s} onClick={() => setStage(stage === s ? '' : s)}>
                    {s}
                  </ChoiceChip>
                ))}
              </div>
            </Section>

            <Section title="ตามต่อครั้งถัดไป *">
              <FollowUpDateChips value={nextFollowUpDate} onChange={setNextFollowUpDate} />
            </Section>

            <Section title="คาดว่าจะสั่งของ">
              <div className="flex gap-2 flex-wrap">
                {['ไม่ทราบ', 'ภายใน 2 สัปดาห์', 'ภายในเดือน', 'สั่งเลย'].map((opt) => (
                  <ChoiceChip key={opt} selected={expectedOrder === opt}
                    onClick={() => setExpectedOrder(expectedOrder === opt ? '' : opt)}>
                    {opt}
                  </ChoiceChip>
                ))}
              </div>
            </Section>
          </>
        )}

        {status === 'won' && (
          <>
            <Section title="คาดว่าจะสั่งของ">
              <p className="text-sm font-bold text-primary">สั่งเลย</p>
            </Section>
            <Section title="มูลค่าโดยประมาณ (บาท)">
              <input id="wonValue" type="text" inputMode="decimal"
                value={wonValue} onChange={(e) => setWonValue(e.target.value.replace(/[^\d.]/g, ''))}
                placeholder="เช่น 50000.50"
                className="w-full h-12 rounded-[10px] border border-input bg-white px-3 text-base num" />
            </Section>
          </>
        )}

        {status === 'lost' && (
          <>
            <Section title="เหตุผลปิดงานไม่สำเร็จ *">
              <div className="flex gap-2 flex-wrap">
                {lostReasons.map((r) => (
                  <ChoiceChip key={r} selected={lostReason === r}
                    onClick={() => setLostReason(lostReason === r ? '' : r)}>
                    {r}
                  </ChoiceChip>
                ))}
              </div>
            </Section>
            <Section title="จบที่ร้าน">
              <div className="flex gap-2 flex-wrap">
                {competitors.map((c) => (
                  <ChoiceChip key={c} selected={competitor === c}
                    onClick={() => setCompetitor(competitor === c ? '' : c)}>
                    {c}
                  </ChoiceChip>
                ))}
              </div>
            </Section>
          </>
        )}

        {isAdmin && inGroupChat && (
          <Section title="ส่งการ์ดเข้ากลุ่ม LINE">
            <div className="flex gap-2">
              <ChoiceChip selected={!sendToGroup} onClick={() => setSendToGroup(false)}>ไม่ส่ง</ChoiceChip>
              <ChoiceChip selected={sendToGroup} onClick={() => setSendToGroup(true)}>ส่ง</ChoiceChip>
            </div>
            <p className="text-xs text-muted-foreground">
              การ์ดจะเข้ากลุ่มที่เปิดหน้านี้{site?.ownerName && ` · งานนี้เป็นของ ${site.ownerName}`}
            </p>
          </Section>
        )}
      </div>

      {/* Bottom Sheets */}
      <Drawer open={progressSheetOpen} onOpenChange={setProgressSheetOpen}>
        <DrawerContent>
          <DrawerHeader className="border-b px-4 py-3">
            <DrawerTitle className="text-base font-bold">ความคืบหน้า ครั้งก่อน</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 py-3 space-y-4 overflow-y-auto max-h-[60vh]">
            {site?.reports?.filter((r) => r.reportType === 'follow_up' && r.note).map((r) => (
              <div key={r.id} className="space-y-1 pb-3 border-b border-divider last:border-b-0 last:pb-0">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="num font-medium">{formatThaiDate(r.reportDate)}</span>
                  <span>·</span> <span>{r.repName}</span>
                </div>
                <p className="text-sm whitespace-pre-wrap">{r.note}</p>
              </div>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={noteSheetOpen} onOpenChange={setNoteSheetOpen}>
        <DrawerContent>
          <DrawerHeader className="border-b px-4 py-3">
            <DrawerTitle className="text-base font-bold">สินค้าที่สนใจ ครั้งก่อน</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 py-3 space-y-4 overflow-y-auto max-h-[60vh]">
            {site?.reports?.filter((r) => {
              const text = r.reportType === 'new' ? r.note : r.productInterest
              return !!text
            }).map((r) => {
              const productText = r.reportType === 'new' ? r.note : r.productInterest
              return (
                <div key={r.id} className="space-y-1 pb-3 border-b border-divider last:border-b-0 last:pb-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="num font-medium">{formatThaiDate(r.reportDate)}</span>
                    <span>·</span> <span>{r.repName}</span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{productText}</p>
                </div>
              )
            })}
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={detailSheetOpen} onOpenChange={setDetailSheetOpen}>
        <DrawerContent>
          <DrawerHeader className="border-b px-4 py-3">
            <DrawerTitle className="text-base font-bold">รายละเอียดหน้างาน ครั้งก่อน</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 py-3 space-y-4 overflow-y-auto max-h-[60vh]">
            {site?.reports?.filter((r) => r.jobDetail).map((r) => (
              <div key={r.id} className="space-y-1 pb-3 border-b border-divider last:border-b-0 last:pb-0">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="num font-medium">{formatThaiDate(r.reportDate)}</span>
                  <span>·</span> <span>{r.repName}</span>
                </div>
                <p className="text-sm whitespace-pre-wrap">{r.jobDetail}</p>
              </div>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Sticky submit */}
      <BottomBar>
        <Button onClick={handleSubmit} disabled={submitting || !canSubmit} size="lg" className="w-full">
          {submitting ? 'กำลังบันทึก...' : sendToGroup ? 'บันทึกและส่งเข้ากลุ่ม' : 'บันทึก'}
        </Button>
      </BottomBar>
    </div>
  )
}
