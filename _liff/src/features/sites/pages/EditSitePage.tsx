import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ContactListEditor } from '@/features/report-new/components/ContactListEditor'
import { FollowUpDateChips } from '@/features/report-new/components/FollowUpDateChips'
import { useOptions } from '@/features/report-new/hooks'
import { useSiteDetail } from '@/features/sites/hooks'
import { siteService } from '@/features/sites/service'
import { useQueryClient } from '@tanstack/react-query'
import { siteKeys } from '@/features/sites/hooks'
import type { ContactInput } from '@/features/report-new/types'

/** แก้ไขข้อมูลงาน — ไม่สร้าง report */
export function EditSitePage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: site, isLoading } = useSiteDetail(code || '')
  const { data: options } = useOptions()

  const [customerName, setCustomerName] = useState('')
  const [amphoe, setAmphoe] = useState('')
  const [stage, setStage] = useState('')
  const [nextFollowUpDate, setNextFollowUpDate] = useState('')
  const [contacts, setContacts] = useState<ContactInput[]>([])
  const [loaded, setLoaded] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Pre-fill จากข้อมูลเดิม
  useEffect(() => {
    if (site && !loaded) {
      setCustomerName(site.customerName || '')
      setAmphoe(site.amphoe || '')
      setStage(site.stage || '')
      setNextFollowUpDate(site.nextFollowUpDate || 'none')
      const mapped: ContactInput[] = (site.contacts || []).map((c) => ({
        name: c.name || '',
        phone: c.phone || '',
        contactType: c.contactType || '',
        authority: c.authority || '',
        role: c.role || '',
      }))
      setContacts(mapped.length > 0 ? mapped : [{ name: '', phone: '', contactType: '', authority: '', role: '' }])
      setLoaded(true)
    }
  }, [site, loaded])

  const stages = options?.stages || ['เริ่มก่อสร้าง', 'กำลังสร้าง', 'ใกล้เสร็จ', 'รอตัดสินใจ', 'เสนอราคาแล้ว', 'อื่นๆ']

  async function handleSubmit() {
    if (!code) return
    setSubmitting(true)

    try {
      const validContacts = contacts.filter((c) => c.name.trim() || c.phone.trim())

      await siteService.updateSite(code, {
        customerName,
        amphoe,
        stage,
        nextFollowUpDate: nextFollowUpDate === 'none' ? 'none' : nextFollowUpDate || undefined,
        contacts: validContacts.length > 0 ? validContacts : undefined,
      })

      // Invalidate cache เพื่อ refresh ข้อมูล
      queryClient.invalidateQueries({ queryKey: siteKeys.detail(code) })
      queryClient.invalidateQueries({ queryKey: siteKeys.all })

      toast.success('บันทึกเรียบร้อยแล้ว')
      navigate(`/sites/${code}`, { replace: true })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่')
    } finally {
      setSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-background flex flex-col">
        <header className="sticky top-0 z-10 bg-background border-b px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-1"><ArrowLeft className="size-5" /></button>
          <div className="h-5 bg-muted rounded w-32 animate-pulse" />
        </header>
        <div className="flex-1 px-4 py-4 space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-16 bg-muted rounded-xl animate-pulse" />)}
        </div>
      </div>
    )
  }

  if (!site) {
    return (
      <div className="min-h-dvh bg-background flex flex-col items-center justify-center gap-3 px-4">
        <p className="text-muted-foreground">ไม่พบข้อมูลงาน</p>
        <Button variant="outline" onClick={() => navigate('/')}>กลับหน้าแรก</Button>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background border-b px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-1" aria-label="กลับ">
            <ArrowLeft className="size-5" />
          </button>
          <div>
            <h1 className="text-base font-bold">แก้ไขข้อมูล <span className="num">#{code}</span></h1>
            <p className="text-sm text-muted-foreground">{site.customerName}</p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6 pb-32">
        {/* ชื่องาน */}
        <section className="space-y-2">
          <Label htmlFor="customerName" className="text-sm font-bold">ชื่องาน / ลูกค้า</Label>
          <Input
            id="customerName"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="ชื่อลูกค้า / โปรเจค"
            className="h-12 text-base"
          />
        </section>

        {/* อำเภอ */}
        <section className="space-y-2">
          <Label htmlFor="amphoe" className="text-sm font-bold">อำเภอ</Label>
          <Input
            id="amphoe"
            value={amphoe}
            onChange={(e) => setAmphoe(e.target.value)}
            placeholder="อำเภอ"
            className="h-12 text-base"
          />
        </section>

        {/* ผู้ติดต่อ */}
        <section className="space-y-2">
          <Label className="text-sm font-bold">ผู้ติดต่อ</Label>
          <ContactListEditor contacts={contacts} onChange={setContacts} />
        </section>

        {/* ขั้นตอน */}
        {site.status === 'following' && (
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

            {/* วันติดตาม */}
            <section className="space-y-2">
              <Label className="text-sm font-bold">วันติดตามถัดไป</Label>
              <FollowUpDateChips value={nextFollowUpDate} onChange={setNextFollowUpDate} />
            </section>
          </>
        )}
      </div>

      {/* Sticky submit */}
      <div className="fixed bottom-0 inset-x-0 bg-background/95 backdrop-blur border-t px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        <Button
          onClick={handleSubmit}
          disabled={submitting}
          size="xl"
          className="w-full"
        >
          {submitting ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
        </Button>
      </div>
    </div>
  )
}
