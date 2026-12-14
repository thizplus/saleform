import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, AlertTriangle, MapPin, Camera, Users, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Section, BottomBar, ChoiceChip } from '@/components/shared'
import { getLiffContext, sendChatMessages } from '@/lib/liff-helpers'
import { addDays } from '@/lib/thai-date'
import { PhotoPicker } from '../components/PhotoPicker'
import { GPSButton, type GeoAddress } from '../components/GPSButton'
import { FollowUpDateChips, NO_FOLLOW_UP } from '../components/FollowUpDateChips'
import { DuplicateDialog } from '../components/DuplicateDialog'
import { UploadProgressSheet, type UploadStep } from '../components/UploadProgressSheet'
import { useOptions, useCreateSite, useCheckDuplicate } from '../hooks'
import { reportNewService } from '../service'
import { ContactListEditor } from '../components/ContactListEditor'
import type { DuplicateMatch, ContactInput } from '../types'

const DRAFT_KEY = 'liff-new-report-draft'
const QUICK_PRODUCTS = ['เหล็กเส้น', 'เหล็กกล่อง', 'H-beam', 'เหล็กตัวซี', 'ไวร์เมช', 'เมทัลชีท']
const TOTAL_STEPS = 4

interface FormData {
  lat: number | null
  lng: number | null
  accuracy: number | null
  tambon: string
  amphoe: string
  province: string
  postcode: string
  photos: { file: File; preview: string }[]
  phone: string
  customerName: string
  contractorName: string
  contactType: string
  contacts: ContactInput[]
  stage: string
  jobType: string
  jobTypeOther: string
  detail: string
  jobDetail: string
  nextFollowUpDate: string
  expectedOrder: string
  closeStatus: string
  closeAmount: string
  closeReason: string
  closeReasonOther: string
}

const defaultForm: FormData = {
  lat: null, lng: null, accuracy: null,
  tambon: '', amphoe: '', province: '', postcode: '',
  photos: [],
  phone: '', customerName: '', contractorName: '',
  contactType: '',
  contacts: [{ name: '', phone: '', contactType: '', authority: '', role: '' }],
  stage: '', jobType: '', jobTypeOther: '',
  detail: '', jobDetail: '',
  nextFollowUpDate: addDays(7),
  expectedOrder: '',
  closeStatus: '', closeAmount: '', closeReason: '', closeReasonOther: '',
}

const STEP_NAMES = ['ตำแหน่ง + รูป', 'ข้อมูลงาน', 'รายละเอียด', 'ปิดงาน + นัด']

/** L5 — รายงานงานใหม่ (4 ขั้น) */
export function NewReportPage() {
  const navigate = useNavigate()
  const { data: options } = useOptions()
  const createMutation = useCreateSite()
  const dupCheck = useCheckDuplicate()

  const [step, setStep] = useState(1)
  const [form, setForm] = useState<FormData>(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed.contacts) {
          parsed.contacts = parsed.contacts.map((c: Record<string, string>) => ({
            name: c.name || '', phone: c.phone || '', contactType: c.contactType || '',
            authority: c.authority || '', role: c.role || '',
          }))
        }
        return { ...defaultForm, ...parsed, photos: [] }
      }
    } catch { /* ignore */ }
    return defaultForm
  })

  const [submitting, setSubmitting] = useState(false)
  const [showDuplicate, setShowDuplicate] = useState(false)
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateMatch[]>([])
  const [_phoneWarning, setPhoneWarning] = useState<DuplicateMatch | null>(null)
  const [draftSaved, setDraftSaved] = useState(false)
  const [uploadSteps, setUploadSteps] = useState<UploadStep[]>([])
  const [showProgress, setShowProgress] = useState(false)
  const [noContact, setNoContact] = useState(false)
  const [kbOpen, setKbOpen] = useState(false)
  const [gpsDups, setGpsDups] = useState<DuplicateMatch[]>([])
  const [gpsDupsDismissed, setGpsDupsDismissed] = useState(false)
  const [showGpsDups, setShowGpsDups] = useState(false)
  const idempotencyKeyRef = useRef(crypto.randomUUID())

  // ซ่อน bottom bar เมื่อแป้นพิมพ์เปิด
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

  // ตรวจซ้ำ GPS
  useEffect(() => {
    if (!form.lat || !form.lng) return
    setGpsDupsDismissed(false)
    dupCheck.mutateAsync({ phone: '', lat: form.lat, lng: form.lng }).then((res) => {
      setGpsDups(res.hasDuplicate ? res.matches : [])
    }).catch(() => setGpsDups([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.lat, form.lng])

  // ตรวจซ้ำเบอร์
  const digits = (form.contacts[0]?.phone?.replace(/\D/g, '') || form.phone.replace(/\D/g, ''))
  useEffect(() => {
    if (digits.length === 10) {
      dupCheck.mutateAsync({ phone: digits, customerName: form.customerName }).then((res) => {
        if (res.hasDuplicate && res.matches.length > 0) setPhoneWarning(res.matches[0])
        else setPhoneWarning(null)
      }).catch(() => {})
    } else { setPhoneWarning(null) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits])

  // Autosave draft
  useEffect(() => {
    const timer = setTimeout(() => {
      const { photos, ...rest } = form
      localStorage.setItem(DRAFT_KEY, JSON.stringify(rest))
      setDraftSaved(true)
      setTimeout(() => setDraftSaved(false), 2000)
    }, 1000)
    return () => clearTimeout(timer)
  }, [form])

  const update = useCallback(<K extends keyof FormData>(key: K, value: FormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }, [])

  const _primaryPhone = form.contacts[0]?.phone?.replace(/\D/g, '') || ''
  const hasAnyContact = form.contacts.some((c) => c.name.trim() || c.phone.trim())
  const contactOk = noContact || hasAnyContact || !!form.customerName.trim() || !!form.contractorName.trim()
  const isClosing = form.closeStatus !== ''
  const isCloseSuccess = form.closeStatus === 'success'
  const isCloseFailed = form.closeStatus === 'failed'

  const missing: string[] = []
  if (!form.lat) missing.push('ตำแหน่ง')
  if (form.photos.length === 0) missing.push('รูป')
  if (!contactOk) missing.push('ผู้ติดต่อ')
  if (!form.nextFollowUpDate) missing.push('วันนัดตาม')
  if (isCloseSuccess && !form.closeAmount) missing.push('ยอดเปิดบิล')
  if (isCloseFailed && !form.closeReason) missing.push('เหตุผลปิดงาน')
  const canSubmit = missing.length === 0

  // Validation per step
  function canGoNext(): boolean {
    if (step === 1) return !!form.lat && form.photos.length > 0
    if (step === 2) return contactOk
    return true
  }

  function handleNext() {
    if (!canGoNext()) {
      toast.error(step === 1 ? 'กรุณาจับตำแหน่งและถ่ายรูป' : 'กรุณาระบุผู้ติดต่อหรือชื่องาน')
      return
    }
    setStep((s) => Math.min(s + 1, TOTAL_STEPS))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleBack() {
    if (step > 1) {
      setStep((s) => s - 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      window.history.length > 1 ? navigate(-1) : navigate('/')
    }
  }

  async function handleSubmit(forceNew = false) {
    if (!canSubmit && !forceNew) return
    setSubmitting(true)

    try {
      if (!forceNew) {
        const dupResult = await dupCheck.mutateAsync({ phone: digits, lat: form.lat, lng: form.lng, customerName: form.customerName })
        if (dupResult.hasDuplicate) {
          setDuplicateMatches(dupResult.matches)
          setShowDuplicate(true)
          setSubmitting(false)
          return
        }
      }

      let photoIds: string[] = []
      if (form.photos.length > 0) {
        const steps: UploadStep[] = form.photos.map((_, i) => ({
          label: `อัปโหลดรูปที่ ${i + 1}`, status: 'pending' as const,
        }))
        steps.push({ label: 'บันทึกข้อมูล', status: 'pending' })
        steps.push({ label: 'ส่งเข้ากลุ่ม', status: 'pending' })
        setUploadSteps(steps)
        setShowProgress(true)

        for (let i = 0; i < form.photos.length; i++) {
          setUploadSteps((prev) => prev.map((s, idx) => idx === i ? { ...s, status: 'uploading' } : s))
          try {
            const result = await reportNewService.uploadPhotos([form.photos[i].file])
            photoIds.push(...result.files.map((f) => f.id))
            setUploadSteps((prev) => prev.map((s, idx) => idx === i ? { ...s, status: 'done' } : s))
          } catch {
            setUploadSteps((prev) => prev.map((s, idx) => idx === i ? { ...s, status: 'error' } : s))
            throw new Error(`อัปโหลดรูปที่ ${i + 1} ไม่สำเร็จ`)
          }
        }
        setUploadSteps((prev) => prev.map((s, idx) => idx === form.photos.length ? { ...s, status: 'uploading' } : s))
      } else {
        setUploadSteps([
          { label: 'บันทึกข้อมูล', status: 'uploading' },
          { label: 'ส่งเข้ากลุ่ม', status: 'pending' },
        ])
        setShowProgress(true)
      }

      const liffCtx = getLiffContext()
      const groupId = liffCtx?.groupId || liffCtx?.roomId || ''
      const validContacts = form.contacts.filter((c) => c.name.trim() || c.phone.trim())

      const result = await createMutation.mutateAsync({
        phone: digits, customerName: form.customerName, customerType: form.contactType,
        contractorName: form.contractorName,
        stage: isClosing ? '' : form.stage,
        jobType: isCloseFailed ? '' : form.jobType,
        jobTypeOther: isCloseFailed ? '' : form.jobTypeOther,
        detail: isCloseFailed ? '' : form.detail,
        jobDetail: form.jobDetail,
        closeStatus: form.closeStatus,
        closeAmount: isCloseSuccess ? parseFloat(form.closeAmount || '0') : 0,
        closeReason: isCloseFailed ? form.closeReason : '',
        closeReasonOther: isCloseFailed && form.closeReason === 'อื่นๆ' ? form.closeReasonOther : '',
        lat: form.lat, lng: form.lng,
        tambon: form.tambon, amphoe: form.amphoe, province: form.province, postcode: form.postcode,
        expectedOrderDate: isCloseSuccess ? 'สั่งเลย' : isCloseFailed ? '' : form.expectedOrder,
        nextFollowUpDate: isClosing ? '' : (form.nextFollowUpDate === NO_FOLLOW_UP ? '' : form.nextFollowUpDate),
        photoIds, contacts: validContacts, forceNew,
        idempotencyKey: idempotencyKeyRef.current, groupId,
      })

      let sent = false
      if (result.chatMessages?.length) { sent = await sendChatMessages(result.chatMessages) }
      if (sent) toast.success('ส่งเข้ากลุ่มแล้ว')
      if (!sent && result.chatMessages?.length) {
        sessionStorage.setItem('pendingChatMessages', JSON.stringify(result.chatMessages))
      } else { sessionStorage.removeItem('pendingChatMessages') }

      setUploadSteps((prev) => prev.map((s) =>
        s.label === 'บันทึกข้อมูล' || s.label === 'ส่งเข้ากลุ่ม' ? { ...s, status: 'done' } : s
      ))

      localStorage.removeItem(DRAFT_KEY)
      setTimeout(() => {
        setShowProgress(false)
        navigate(`/success?code=${result.site.siteCode}&name=${encodeURIComponent(result.site.customerName)}&sent=${sent}`)
      }, 500)
    } catch (err) {
      setShowProgress(false)
      toast.error(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่')
    } finally {
      setSubmitting(false)
    }
  }

  const stages = options?.stages || ['เริ่มก่อสร้าง', 'กำลังสร้าง', 'ใกล้เสร็จ', 'รอตัดสินใจ', 'เสนอราคาแล้ว', 'อื่นๆ']
  const jobTypes = options?.jobTypes || ['สำรวจหน้างาน', 'เสนอราคา', 'วัดหน้างาน', 'ส่งของ', 'เก็บเงิน', 'อื่นๆ']
  const products = options?.products || QUICK_PRODUCTS
  const closeReasons = options?.closeReasons || ['มาช้าไปสั่งแผ่นไปแล้ว', 'ราคาสู้คู่แข่งไม่ได้', 'ไม่พบผู้มีอำนาจตัดสินใจ', 'ใช้เจ้าเดิม/เจ้าประจำ', 'คิวผลิต/ขนส่งไม่ทัน', 'ใช้แผ่นเก่า/กระเบื้อง/อื่นๆ', 'อื่นๆ']

  return (
    <div className="min-h-dvh bg-background flex flex-col pb-24">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-card border-b px-1 flex flex-col">
        <div className="flex items-center h-14">
          <button onClick={handleBack} className="size-11 flex items-center justify-center shrink-0" aria-label="กลับ">
            <ArrowLeft className="size-5" />
          </button>
          <div className="flex-1 min-w-0 px-1">
            <p className="text-[17px] font-semibold">รายงานงานใหม่</p>
            <p className="text-xs text-muted-foreground">ขั้นที่ <b>{step}</b> จาก {TOTAL_STEPS} · {STEP_NAMES[step - 1]}</p>
          </div>
          {draftSaved && (
            <span className="text-xs text-muted-foreground flex items-center gap-1 pr-3">
              <Check className="size-3" /> บันทึกร่าง
            </span>
          )}
        </div>

        {/* Progress bar */}
        <div className="flex gap-1 px-4 pb-2">
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <div
              key={i}
              className={`flex-1 h-1 rounded-full transition-colors ${
                i < step ? 'bg-primary' : 'bg-border'
              }`}
            />
          ))}
        </div>
      </header>

      {/* Step content */}
      <div className="flex-1 flex flex-col gap-2 mt-2">
        {/* ===== STEP 1: ตำแหน่ง + รูป ===== */}
        {step === 1 && (
          <>
            <Section title="ตำแหน่งหน้างาน *">
              <GPSButton
                lat={form.lat} lng={form.lng}
                onLocation={(la, ln, acc) => { update('lat', la); update('lng', ln); update('accuracy', acc ?? null) }}
                onAddress={(geo: GeoAddress) => { update('tambon', geo.tambon); update('amphoe', geo.amphoe); update('province', geo.province); update('postcode', geo.postcode) }}
                address={form.tambon || form.amphoe ? { tambon: form.tambon, amphoe: form.amphoe, province: form.province, postcode: form.postcode } : null}
              />
              {gpsDups.length > 0 && !gpsDupsDismissed && (
                <GpsDuplicateBanner
                  count={gpsDups.length}
                  onView={() => setShowGpsDups(true)}
                  onDismiss={() => setGpsDupsDismissed(true)}
                />
              )}
            </Section>

            <Section>
              <Label className="text-base font-semibold">รูปหน้างาน * <span className="font-normal text-muted-foreground">({form.photos.length}/6)</span></Label>
              <PhotoPicker photos={form.photos} onChange={(photos) => update('photos', photos)} max={6} />
            </Section>
          </>
        )}

        {/* ===== STEP 2: ชื่องาน + ผู้ติดต่อ ===== */}
        {step === 2 && (
          <>
            <Section title="ข้อมูลหน้างาน">
              <div className="space-y-2">
                <Label htmlFor="customerName" className="text-sm font-semibold">ชื่องาน / ชื่อโปรเจค</Label>
                <Input id="customerName" value={form.customerName} onChange={(e) => update('customerName', e.target.value)}
                  placeholder="เช่น บ้านคุณสมชาย, โปรเจคหมู่บ้าน..." className="h-12 text-base" />
              </div>
            </Section>

            <Section title="ผู้ติดต่อ">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={noContact}
                  onChange={() => setNoContact((v) => !v)}
                  className="size-5 rounded-[6px] border-border accent-primary"
                />
                <span className="text-sm">ยังไม่เจอใครที่หน้างาน</span>
              </label>

              {noContact ? (
                <p className="rounded-[10px] bg-muted p-3 text-sm text-muted-foreground">
                  ระบบใช้ตำแหน่ง GPS ตรวจงานซ้ำแทน ครั้งหน้าที่มาเจอใครค่อยเพิ่มเบอร์ตอนอัปเดตงาน
                </p>
              ) : (
                <ContactListEditor contacts={form.contacts} onChange={(contacts) => update('contacts', contacts)} />
              )}
            </Section>
          </>
        )}

        {/* ===== STEP 3: รายละเอียด ===== */}
        {step === 3 && (
          <>
            {/* สถานะงาน */}
            {!isClosing && (
              <Section title="สถานะงาน">
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
                  {stages.map((s) => (
                    <ChoiceChip key={s} selected={form.stage === s} onClick={() => update('stage', form.stage === s ? '' : s)}>
                      {s}
                    </ChoiceChip>
                  ))}
                </div>
              </Section>
            )}

            {/* ตัวเลือกงาน */}
            {!isCloseFailed && (
              <Section title="ตัวเลือกงาน">
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
                  {jobTypes.map((j) => (
                    <ChoiceChip key={j} selected={form.jobType === j} onClick={() => {
                      update('jobType', form.jobType === j ? '' : j)
                      if (j !== 'อื่นๆ') update('jobTypeOther', '')
                    }}>
                      {j}
                    </ChoiceChip>
                  ))}
                </div>
                {form.jobType === 'อื่นๆ' && (
                  <Input value={form.jobTypeOther} onChange={(e) => update('jobTypeOther', e.target.value)}
                    placeholder="ระบุงานอื่นๆ..." className="h-12 text-base mt-1.5" />
                )}
              </Section>
            )}

            {/* สินค้าที่สนใจ */}
            {!isCloseFailed && (
              <Section title="สินค้าที่สนใจ">
                <div className="flex flex-wrap gap-1.5">
                  {products.map((p) => (
                    <button key={p} type="button" onClick={() => update('detail', form.detail ? `${form.detail.trimEnd()} ${p}` : `สนใจ${p}`)}
                      className="h-9 px-3 rounded-[10px] bg-muted text-xs active:bg-muted-foreground/20">+ {p}</button>
                  ))}
                </div>
                <Textarea id="detail" value={form.detail} onChange={(e) => update('detail', e.target.value)}
                  placeholder="สินค้าที่ลูกค้าสนใจ..." rows={3} className="text-base" />
              </Section>
            )}

            {/* รายละเอียดหน้างาน */}
            <Section title="รายละเอียดหน้างาน">
              <Textarea id="jobDetail" value={form.jobDetail} onChange={(e) => update('jobDetail', e.target.value)}
                placeholder="รายละเอียดสิ่งที่พบ / คุยกับลูกค้า..." rows={3} className="text-base" />
            </Section>
          </>
        )}

        {/* ===== STEP 4: ปิดงาน + นัด + สรุป ===== */}
        {step === 4 && (
          <>
            {/* ปิดงาน */}
            <Section title="ปิดงาน">
              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={() => { update('closeStatus', ''); update('closeAmount', ''); update('closeReason', ''); update('closeReasonOther', ''); update('nextFollowUpDate', addDays(7)) }}
                  className={`flex flex-col items-center justify-center gap-1 h-16 rounded-[10px] border-2 text-sm font-semibold transition-colors bg-white ${!isClosing ? 'border-primary text-primary' : 'border-border text-muted-foreground'}`}>
                  <span className="text-xs">ยังไม่ปิด</span>
                </button>
                <button type="button" onClick={() => { update('closeStatus', form.closeStatus === 'success' ? '' : 'success'); update('closeReason', ''); update('closeReasonOther', ''); if (form.closeStatus !== 'success') update('nextFollowUpDate', NO_FOLLOW_UP) }}
                  className={`flex flex-col items-center justify-center gap-1 h-16 rounded-[10px] border-2 text-sm font-semibold transition-colors bg-white ${isCloseSuccess ? 'border-success text-success' : 'border-border text-muted-foreground'}`}>
                  <span className="text-xs">ปิดสำเร็จ</span>
                </button>
                <button type="button" onClick={() => { update('closeStatus', form.closeStatus === 'failed' ? '' : 'failed'); update('closeAmount', ''); if (form.closeStatus !== 'failed') update('nextFollowUpDate', NO_FOLLOW_UP) }}
                  className={`flex flex-col items-center justify-center gap-1 h-16 rounded-[10px] border-2 text-sm font-semibold transition-colors bg-white ${isCloseFailed ? 'border-destructive text-destructive' : 'border-border text-muted-foreground'}`}>
                  <span className="text-xs">ปิดไม่สำเร็จ</span>
                </button>
              </div>

              {isCloseSuccess && (
                <div className="space-y-2 mt-2">
                  <Label className="text-sm font-semibold">ยอดเปิดบิล (บาท) *</Label>
                  <Input type="text" inputMode="decimal" value={form.closeAmount}
                    onChange={(e) => update('closeAmount', e.target.value.replace(/[^\d.]/g, ''))}
                    placeholder="เช่น 50000.50" className="h-12 text-base num" />
                </div>
              )}

              {isCloseFailed && (
                <div className="space-y-2 mt-2">
                  <Label className="text-sm font-semibold">เหตุผลที่ไม่สำเร็จ *</Label>
                  <div className="flex gap-2 flex-wrap">
                    {closeReasons.map((r) => (
                      <ChoiceChip key={r} selected={form.closeReason === r} onClick={() => {
                        update('closeReason', form.closeReason === r ? '' : r)
                        if (r !== 'อื่นๆ') update('closeReasonOther', '')
                      }}>{r}</ChoiceChip>
                    ))}
                  </div>
                  {form.closeReason === 'อื่นๆ' && (
                    <Input value={form.closeReasonOther} onChange={(e) => update('closeReasonOther', e.target.value)}
                      placeholder="ระบุเหตุผล..." className="h-12 text-base" />
                  )}
                </div>
              )}
            </Section>

            {/* นัดติดตาม */}
            <Section title={`นัดติดตาม ${!isClosing ? '*' : ''}`}>
              <FollowUpDateChips
                value={isClosing ? NO_FOLLOW_UP : form.nextFollowUpDate}
                onChange={(d) => update('nextFollowUpDate', d)}
                disabled={isClosing}
              />

              {!isCloseFailed && (
                <div className="space-y-2 mt-2">
                  <Label className="text-sm font-semibold">คาดว่าจะสั่งของ</Label>
                  {isCloseSuccess ? (
                    <p className="text-sm font-bold text-primary">สั่งเลย</p>
                  ) : (
                    <div className="flex gap-2 flex-wrap">
                      {['ไม่ทราบ', 'ภายใน 2 สัปดาห์', 'ภายในเดือน', 'สั่งเลย'].map((opt) => (
                        <ChoiceChip key={opt} selected={form.expectedOrder === opt}
                          onClick={() => update('expectedOrder', form.expectedOrder === opt ? '' : opt)}>
                          {opt}
                        </ChoiceChip>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Section>

            {/* สรุปก่อนส่ง */}
            <Section title="ตรวจสอบก่อนส่ง">
              <div className="space-y-2 text-sm">
                <ReviewItem icon={MapPin} label="ตำแหน่ง" value={form.lat ? `${form.amphoe || 'ได้แล้ว'}` : undefined} />
                <ReviewItem icon={Camera} label="รูป" value={form.photos.length > 0 ? `${form.photos.length} รูป` : undefined} />
                <ReviewItem icon={Users} label="ผู้ติดต่อ" value={contactOk ? (noContact ? 'ยังไม่เจอ' : `${form.contacts.filter(c => c.name || c.phone).length} คน`) : undefined} />
                <ReviewItem icon={FileText} label="ชื่องาน" value={form.customerName || undefined} />
              </div>
            </Section>
          </>
        )}
      </div>

      {/* Bottom Bar */}
      <BottomBar className={`transition-transform duration-200 ${kbOpen ? 'translate-y-full' : ''}`}
        hint={step === 4 && missing.length > 0 ? (
          <p className="text-xs"><span className="text-muted-foreground">ยังขาด</span> <b className="text-destructive">{missing.join(' · ')}</b></p>
        ) : step === 4 && canSubmit ? (
          <p className="text-xs font-bold text-success">ครบแล้ว พร้อมส่ง</p>
        ) : undefined}
      >
        {step > 1 && (
          <Button variant="outline" size="lg" onClick={handleBack} className="flex-1">
            ย้อนกลับ
          </Button>
        )}
        {step < TOTAL_STEPS ? (
          <Button size="lg" onClick={handleNext} className="flex-[2]">
            ถัดไป
          </Button>
        ) : (
          <Button size="lg" onClick={() => handleSubmit(false)} disabled={submitting || !canSubmit} className="flex-[2]">
            {submitting ? 'กำลังบันทึก...' : 'บันทึกและส่งเข้ากลุ่ม'}
          </Button>
        )}
      </BottomBar>

      {/* Dialogs */}
      <DuplicateDialog open={showGpsDups} matches={gpsDups} pendingNote={form.detail} pendingPhotos={form.photos}
        onForceNew={() => { setShowGpsDups(false); setGpsDupsDismissed(true) }} onClose={() => setShowGpsDups(false)} />
      <DuplicateDialog open={showDuplicate} matches={duplicateMatches} pendingNote={form.detail} pendingPhotos={form.photos}
        onForceNew={() => { setShowDuplicate(false); handleSubmit(true) }} onClose={() => setShowDuplicate(false)} />
      <UploadProgressSheet open={showProgress} steps={uploadSteps} />
    </div>
  )
}

/** แถวสรุปก่อนส่ง */
function ReviewItem({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value?: string }) {
  return (
    <div className="flex items-center gap-2 py-1.5">
      <div className={`size-6 rounded-full flex items-center justify-center ${value ? 'bg-primary' : 'bg-border'}`}>
        {value ? <Check className="size-3.5 text-white" /> : <Icon className="size-3.5 text-muted-foreground" />}
      </div>
      <span className="text-muted-foreground">{label}</span>
      {value && <span className="ml-auto font-medium truncate max-w-[180px]">{value}</span>}
    </div>
  )
}

/** Inline warning card — GPS duplicate */
function GpsDuplicateBanner({ count, onView, onDismiss }: { count: number; onView: () => void; onDismiss: () => void }) {
  return (
    <div className="rounded-[10px] bg-muted p-3 space-y-2">
      <div className="flex items-start gap-2 text-sm">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-primary" />
        <div>
          <b>อาจเป็นหน้างานเดิม</b>{' '}
          <span className="text-muted-foreground">
            พบ <span className="num font-bold">{count}</span> งานใกล้ตรงนี้
          </span>
        </div>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="flex-1 text-primary" onClick={onView}>
          ดูงานทั้งหมด ({count})
        </Button>
        <Button variant="outline" size="sm" className="flex-1" onClick={onDismiss}>
          ไม่ใช่ — งานใหม่
        </Button>
      </div>
    </div>
  )
}
