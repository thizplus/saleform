import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { AppBar, BottomBar, Section } from '@/components/shared'
import { useCheckInStatus, useEveningSummary } from './hooks'
import { NO_VEHICLE_PLATE } from './service'
import { sendChatMessages } from '@/lib/liff-helpers'

export function EveningSummaryPage() {
  const navigate = useNavigate()
  const { data: status } = useCheckInStatus()
  const summaryMutation = useEveningSummary()

  const [mileage, setMileage] = useState('')
  const [callCount, setCallCount] = useState(0)
  const [submitting, setSubmitting] = useState(false)

  const noVehicle = status?.today?.licensePlate === NO_VEHICLE_PLATE
  const morningMileage = status?.today?.mileage
  const dailyKm = morningMileage && mileage ? parseInt(mileage) - morningMileage : null
  const belowMorning = dailyKm != null && dailyKm < 0
  const canSubmit = !!status?.today && (noVehicle || (mileage.trim() && !belowMorning)) && !submitting

  const thaiDateShort = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })

  async function handleSubmit() {
    if (!canSubmit) return
    setSubmitting(true)
    try {
      const result = await summaryMutation.mutateAsync({
        mileage: noVehicle ? 0 : parseInt(mileage, 10),
        callCount,
        billCount: 0,
        oldCustomerAmount: 0,
        newCustomerAmount: 0,
      })
      if (result.chatMessages?.length) {
        await sendChatMessages(result.chatMessages)
      }
      toast.success('บันทึกสรุปงานประจำวันสำเร็จ!')
      navigate('/')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ไม่สามารถบันทึกได้')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh bg-background flex flex-col pb-20">
      <AppBar title="สรุปงานประจำวัน" subtitle={thaiDateShort} />

      <div className="flex-1 flex flex-col gap-2 mt-2">
        {/* รถและระยะทาง */}
        <Section title="รถและระยะทาง">
          {status?.today?.licensePlate && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">ทะเบียนรถวันนี้</span>
              <Badge variant="default">{status.today.licensePlate}</Badge>
            </div>
          )}

          {!noVehicle && (
            <>
              <div className="space-y-2">
                <label className="text-sm font-semibold">เลขไมล์ตอนเย็น *</label>
                <Input
                  type="text" inputMode="numeric"
                  value={mileage}
                  onChange={(e) => setMileage(e.target.value.replace(/\D/g, ''))}
                  placeholder={morningMileage ? `ไมล์เช้า: ${morningMileage.toLocaleString()}` : 'เลขไมล์'}
                  className="h-12 text-xl num font-semibold"
                />
                {belowMorning && (
                  <p className="text-xs text-destructive">เลขไมล์ตอนเย็นน้อยกว่าตอนเช้า กรุณาตรวจสอบอีกครั้ง</p>
                )}
              </div>

              <div className="flex items-center justify-between text-sm">
                {morningMileage ? (
                  <span className="text-muted-foreground">ไมล์เช้า <b className="num">{morningMileage.toLocaleString()}</b></span>
                ) : <span />}
                {dailyKm != null && dailyKm > 0 && (
                  <span className="bg-muted rounded-[10px] px-3 py-1.5 text-sm">
                    วิ่งวันนี้ <b className="num text-primary">{dailyKm.toLocaleString()} กม.</b>
                  </span>
                )}
              </div>
            </>
          )}
        </Section>

        {/* การติดตามลูกค้า — Stepper */}
        <Section title="การติดตามลูกค้า" description="ไม่ต้องกรอกยอดบิล — ใช้จากไฟล์บิลที่แอดมินอัปโหลด">
          <div className="space-y-2">
            <label className="text-sm font-semibold">จำนวนโทรวันนี้</label>
            <div className="grid grid-cols-[52px_1fr_52px] h-[52px] border border-border rounded-[10px] overflow-hidden">
              <button type="button"
                onClick={() => setCallCount((c) => Math.max(0, c - 1))}
                className="flex items-center justify-center bg-muted text-primary text-xl font-bold active:bg-muted-foreground/20">
                <Minus className="size-5" />
              </button>
              <div className="flex items-center justify-center text-xl num font-semibold border-x border-border">
                {callCount}
              </div>
              <button type="button"
                onClick={() => setCallCount((c) => c + 1)}
                className="flex items-center justify-center bg-muted text-primary text-xl font-bold active:bg-muted-foreground/20">
                <Plus className="size-5" />
              </button>
            </div>
          </div>
        </Section>
      </div>

      <BottomBar>
        <Button onClick={handleSubmit} disabled={!canSubmit} size="lg" className="w-full">
          {submitting ? 'กำลังบันทึก...' : 'บันทึกสรุปงานและปิดวัน'}
        </Button>
      </BottomBar>
    </div>
  )
}
