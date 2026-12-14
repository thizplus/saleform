import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AppBar, BottomBar, ChoiceChip, Section } from '@/components/shared'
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

  useEffect(() => {
    if (site && !loaded) {
      setCustomerName(site.customerName || '')
      setAmphoe(site.amphoe || '')
      setStage(site.stage || '')
      setNextFollowUpDate(site.nextFollowUpDate || 'none')
      const mapped: ContactInput[] = (site.contacts || []).map((c) => ({
        name: c.name || '', phone: c.phone || '', contactType: c.contactType || '', authority: c.authority || '', role: c.role || '',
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
        customerName, amphoe, stage,
        nextFollowUpDate: nextFollowUpDate === 'none' ? 'none' : nextFollowUpDate || undefined,
        contacts: validContacts.length > 0 ? validContacts : undefined,
      })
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
        <AppBar title="แก้ไขข้อมูล" onBack={() => navigate(-1)} />
        <div className="flex-1 space-y-2 mt-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-card px-4 py-4">
              <div className="h-16 bg-muted rounded-[10px] animate-pulse" />
            </div>
          ))}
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
    <div className="min-h-dvh bg-background flex flex-col pb-20">
      <AppBar
        title={`แก้ไขข้อมูล #${code}`}
        subtitle={site.customerName}
        onBack={() => navigate(-1)}
      />

      <div className="flex-1 flex flex-col gap-2 mt-2">
        {/* Section 1: ข้อมูลงาน */}
        <Section title="ข้อมูลงาน">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="customerName" className="text-sm font-semibold">ชื่องาน / ลูกค้า</Label>
              <Input id="customerName" value={customerName} onChange={(e) => setCustomerName(e.target.value)}
                placeholder="ชื่อลูกค้า / โปรเจค" className="h-12 text-base" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amphoe" className="text-sm font-semibold">อำเภอ</Label>
              <Input id="amphoe" value={amphoe} onChange={(e) => setAmphoe(e.target.value)}
                placeholder="อำเภอ" className="h-12 text-base" />
            </div>
          </div>
        </Section>

        {/* Section 2: ผู้ติดต่อ */}
        <Section title="ผู้ติดต่อ">
          <ContactListEditor contacts={contacts} onChange={setContacts} />
        </Section>

        {/* Section 3: ติดตาม (เฉพาะ following) */}
        {site.status === 'following' && (
          <Section title="การติดตาม" description="แสดงเฉพาะงานที่กำลังติดตาม · แก้ไขข้อมูลไม่สร้างรายงานใหม่">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">ขั้นตอนตอนนี้</Label>
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
                  {stages.map((s) => (
                    <ChoiceChip key={s} selected={stage === s} onClick={() => setStage(stage === s ? '' : s)}>
                      {s}
                    </ChoiceChip>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-semibold">วันติดตามถัดไป</Label>
                <FollowUpDateChips value={nextFollowUpDate} onChange={setNextFollowUpDate} />
              </div>
            </div>
          </Section>
        )}
      </div>

      {/* Bottom Bar — ยกเลิก + บันทึก (1:2) */}
      <BottomBar>
        <Button variant="outline" size="lg" onClick={() => navigate(-1)} className="flex-1">
          ยกเลิก
        </Button>
        <Button size="lg" onClick={handleSubmit} disabled={submitting} className="flex-[2]">
          {submitting ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
        </Button>
      </BottomBar>
    </div>
  )
}
