import { useState } from 'react'
import liff from '@line/liff'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { HeroHeader, BottomBar, ChoiceChip } from '@/components/shared'
import { useAuthStore } from '@/stores/auth'
import { useOptions } from '@/features/report-new/hooks'
import { authService } from '../service'

interface RegisterPageProps {
  onSuccess: () => void
}

/** L1 — ลงทะเบียนครั้งเดียว */
export function RegisterPage({ onSuccess }: RegisterPageProps) {
  const setAuth = useAuthStore((s) => s.setAuth)
  const { data: options } = useOptions()

  const displayName = liff.getDecodedIDToken?.()?.name || ''
  const pictureUrl = liff.getDecodedIDToken?.()?.picture || ''

  const [nickname, setNickname] = useState(displayName)
  const [phone, setPhone] = useState('')
  const [selectedAreas, setSelectedAreas] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)

  const amphoes = options?.amphoes || []

  function toggleArea(amphoe: string) {
    setSelectedAreas((prev) =>
      prev.includes(amphoe) ? prev.filter((a) => a !== amphoe) : [...prev, amphoe]
    )
  }

  async function handleSubmit() {
    if (!nickname.trim()) { toast.error('กรุณากรอกชื่อเล่น'); return }
    setSubmitting(true)
    try {
      const idToken = liff.getIDToken()
      if (!idToken) { toast.error('ไม่พบ ID token กรุณาปิดแล้วเปิดใหม่'); return }
      const data = await authService.register({
        idToken, nickname: nickname.trim(), areas: selectedAreas, phone: phone.replace(/\D/g, ''),
      })
      if (data.token) setAuth(data.token, data.profile)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ลงทะเบียนไม่สำเร็จ กรุณาลองใหม่')
    } finally { setSubmitting(false) }
  }

  return (
    <div className="min-h-dvh bg-background flex flex-col pb-24">
      {/* Hero Header กรมท่า + avatar */}
      <HeroHeader>
        <div className="flex items-center gap-3 mt-1">
          {pictureUrl ? (
            <img src={pictureUrl} alt="" className="size-[52px] rounded-full border-2 border-white/30" />
          ) : (
            <div className="size-[52px] rounded-full bg-white/20 flex items-center justify-center text-xl font-bold text-white">
              {(displayName || '?')[0]}
            </div>
          )}
          <div>
            <p className="text-lg font-bold">สวัสดี {displayName || 'คุณ'}</p>
            <p className="text-xs text-[#C9D6EA]">ลงทะเบียนครั้งเดียวเพื่อเริ่มส่งรายงาน</p>
          </div>
        </div>
      </HeroHeader>

      <div className="flex-1 flex flex-col gap-2 mt-2">
        {/* ชื่อเล่น */}
        <div className="bg-card px-4 py-4 space-y-2">
          <Label htmlFor="nickname" className="text-sm font-semibold">ชื่อเล่นในทีม <span className="text-destructive">*</span></Label>
          <Input id="nickname" value={nickname} onChange={(e) => setNickname(e.target.value)}
            placeholder="เช่น บอม" className="h-12 text-base" />
          <p className="text-[13px] text-muted-foreground">ใช้แสดงในรายงานและข้อความเข้ากลุ่ม</p>
        </div>

        {/* เบอร์โทร */}
        <div className="bg-card px-4 py-4 space-y-2">
          <Label htmlFor="phone" className="text-sm font-semibold">เบอร์โทรของคุณ</Label>
          <Input id="phone" type="tel" inputMode="numeric" value={phone}
            onChange={(e) => setPhone(e.target.value)} placeholder="08X-XXX-XXXX" className="h-12 text-base" />
        </div>

        {/* พื้นที่ */}
        {amphoes.length > 0 && (
          <div className="bg-card px-4 py-4 space-y-2">
            <Label className="text-sm font-semibold">พื้นที่รับผิดชอบ</Label>
            <div className="flex flex-wrap gap-2">
              {amphoes.map((a) => (
                <ChoiceChip key={a} selected={selectedAreas.includes(a)} onClick={() => toggleArea(a)}>
                  {a}
                </ChoiceChip>
              ))}
            </div>
            {selectedAreas.length > 0 && (
              <p className="text-xs text-muted-foreground">
                เลือก {selectedAreas.length} พื้นที่: {selectedAreas.join(', ')}
              </p>
            )}
          </div>
        )}
      </div>

      <BottomBar>
        <Button onClick={handleSubmit} disabled={submitting || !nickname.trim()} size="lg" className="w-full">
          {submitting ? 'กำลังส่ง...' : 'ส่งให้แอดมินอนุมัติ'}
        </Button>
      </BottomBar>
    </div>
  )
}
