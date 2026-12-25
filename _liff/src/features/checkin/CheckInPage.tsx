import { useState, useRef } from 'react'
import { Camera } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { HeroHeader, BottomBar, Section } from '@/components/shared'
import { reportNewService } from '@/features/report-new/service'
import { useOptions } from '@/features/report-new/hooks'
import { sendChatMessages } from '@/lib/liff-helpers'
import { useAuthStore } from '@/stores/auth'
import { useCheckInStatus, useCheckIn } from './hooks'
import { NO_VEHICLE_PLATE } from './service'

interface CheckInPageProps {
  onDone: () => void
}

export function CheckInPage({ onDone }: CheckInPageProps) {
  const { data: status, isLoading } = useCheckInStatus()
  const { data: options } = useOptions()
  const checkInMutation = useCheckIn()
  const profile = useAuthStore((s) => s.profile)

  const [plate, setPlate] = useState('')
  const [mileage, setMileage] = useState('')
  const [route, setRoute] = useState('')
  const [selfie, setSelfie] = useState<{ file: File; preview: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!isLoading && status?.checkedIn) {
    onDone()
    return null
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-primary">
        <p className="text-white/60">กำลังตรวจสอบ...</p>
      </div>
    )
  }

  function handleSelfie(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setSelfie({ file, preview: URL.createObjectURL(file) })
  }

  const noVehicle = plate === NO_VEHICLE_PLATE
  const canSubmit = plate.trim() && (noVehicle || mileage.trim()) && selfie && !submitting

  // สิ่งที่ยังขาด
  const missingLabels: string[] = []
  if (!plate.trim()) missingLabels.push('ทะเบียน')
  if (!noVehicle && !mileage.trim()) missingLabels.push('ไมล์')
  if (!selfie) missingLabels.push('เซลฟี่')

  async function handleSubmit() {
    if (!canSubmit || !selfie) return
    setSubmitting(true)
    try {
      let selfieKey = ''
      const uploadResult = await reportNewService.uploadPhotos([selfie.file])
      if (uploadResult.files.length > 0) selfieKey = uploadResult.files[0].id

      const result = await checkInMutation.mutateAsync({
        licensePlate: plate.trim(),
        mileage: noVehicle ? 0 : parseInt(mileage, 10),
        route: route.trim() || undefined,
        selfieKey,
      })

      if (result.chatMessages?.length) {
        await sendChatMessages(result.chatMessages)
      }
      toast.success('เช็คอินสำเร็จ!')
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เช็คอินไม่สำเร็จ')
    } finally {
      setSubmitting(false)
    }
  }

  // Thai greeting by time
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'เช้า' : hour < 17 ? 'บ่าย' : 'เย็น'
  const thaiDate = new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  // ไมล์ล่าสุดเป็นของรถคันก่อน — ไม่แสดงถ้าวันนี้เลือกคันอื่น
  const lastMileage = !plate || plate === status?.lastPlate ? status?.lastMileage : undefined
  const mileageDiff = lastMileage && mileage ? parseInt(mileage) - lastMileage : null

  return (
    <div className="min-h-dvh bg-background flex flex-col pb-24">
      {/* Hero Header */}
      <HeroHeader>
        <p className="text-xs text-[#C9D6EA] mb-1">{thaiDate}</p>
        <p className="text-[22px] font-bold leading-tight">
          สวัสดีตอน{greeting} คุณ{profile?.nickname || profile?.displayName}
        </p>
        <p className="text-sm text-[#C9D6EA] mt-1">เช็คอินก่อนเริ่มงาน</p>
      </HeroHeader>

      <div className="flex-1 flex flex-col gap-2 mt-2">
        {/* ทะเบียนรถ */}
        <Section title="ทะเบียนรถ *">
          <Select value={plate} onValueChange={(v) => setPlate(v ?? '')}>
            <SelectTrigger className="h-12 text-base">
              <SelectValue placeholder="เลือกทะเบียนรถ" />
            </SelectTrigger>
            <SelectContent>
              {(options?.vehiclePlates || []).map((p) => (
                <SelectItem key={p} value={p} className="text-base">{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {status?.lastPlate && (
            <p className="text-xs text-muted-foreground">คันที่ใช้ครั้งก่อน: <b>{status.lastPlate}</b></p>
          )}
        </Section>

        {/* เลขไมล์ */}
        {!noVehicle && (
          <Section title="เลขไมล์ *">
            <Input
              type="text" inputMode="numeric"
              value={mileage}
              onChange={(e) => setMileage(e.target.value.replace(/\D/g, ''))}
              placeholder={lastMileage ? `ล่าสุด: ${lastMileage.toLocaleString()}` : 'เลขไมล์วันนี้'}
              className="h-12 text-xl num font-semibold"
            />
            {!!lastMileage && (
              <p className="text-xs text-muted-foreground">
                ไมล์ล่าสุด ({status?.lastMileageEvening ? 'เย็นครั้งก่อน' : 'เช้าครั้งก่อน'}){' '}
                <span className="num font-medium">{lastMileage.toLocaleString()}</span>
                {mileageDiff != null && mileageDiff > 0 && (
                  <> · ต่างกัน <span className="num font-bold text-primary">{mileageDiff.toLocaleString()}</span> กม.</>
                )}
              </p>
            )}
          </Section>
        )}

        {/* เส้นทางวิ่ง */}
        <Section title="เส้นทางวิ่ง" description="แสดงในข้อความเช็คอินที่ส่งเข้ากลุ่ม">
          <Input
            type="text" value={route}
            onChange={(e) => setRoute(e.target.value)}
            placeholder="เช่น โซนนครราชสีมา-ปากช่อง"
            className="h-12 text-base"
          />
        </Section>

        {/* เซลฟี่ */}
        <Section title="รูปเซลฟี่ *">
          <input ref={fileRef} type="file" accept="image/*" capture="user" onChange={handleSelfie} className="hidden" />
          {selfie ? (
            <div className="relative">
              <img src={selfie.preview} alt="" className="w-full h-[150px] rounded-[10px] object-cover" />
              <button type="button" onClick={() => fileRef.current?.click()}
                className="absolute bottom-2 right-2 h-9 px-3 rounded-[10px] bg-white/90 text-sm font-medium shadow">
                ถ่ายใหม่
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()}
              className="w-full h-[150px] rounded-[10px] border-[1.5px] border-dashed border-muted-foreground/40 bg-muted/30 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <Camera className="size-8" />
              <span className="text-sm">กดถ่ายเซลฟี่</span>
            </button>
          )}
        </Section>
      </div>

      {/* Bottom Bar */}
      <BottomBar hint={missingLabels.length > 0 ? (
        <p className="text-xs">
          <span className="text-muted-foreground">ยังขาด</span>{' '}
          {missingLabels.map((l, i) => (
            <span key={l}>
              {i > 0 && ' '}
              <span className="inline-block px-2 py-0.5 rounded-[6px] bg-muted text-muted-foreground text-xs font-medium">{l}</span>
            </span>
          ))}
        </p>
      ) : undefined}>
        <Button onClick={handleSubmit} disabled={!canSubmit} size="lg" className="w-full">
          {submitting ? 'กำลังบันทึก...' : 'เช็คอิน'}
        </Button>
      </BottomBar>
    </div>
  )
}
