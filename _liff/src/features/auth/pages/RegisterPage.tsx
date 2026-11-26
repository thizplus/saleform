import { useState } from 'react'
import liff from '@line/liff'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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

  // ข้อมูล LINE profile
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
    if (!nickname.trim()) {
      toast.error('กรุณากรอกชื่อเล่น')
      return
    }

    setSubmitting(true)
    try {
      const idToken = liff.getIDToken()
      if (!idToken) {
        toast.error('ไม่พบ ID token กรุณาปิดแล้วเปิดใหม่')
        return
      }

      const data = await authService.register({
        idToken,
        nickname: nickname.trim(),
        areas: selectedAreas,
        phone: phone.replace(/\D/g, ''),
      })

      if (data.token) {
        setAuth(data.token, data.profile)
      }
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ลงทะเบียนไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        {/* Profile header */}
        <div className="text-center space-y-2">
          {pictureUrl && (
            <img src={pictureUrl} alt="" className="size-16 rounded-full mx-auto" />
          )}
          <p className="text-lg font-bold">สวัสดี {displayName || 'คุณ'}</p>
          <p className="text-sm text-muted-foreground">
            ลงทะเบียนครั้งเดียวเพื่อเริ่มส่งรายงาน
          </p>
        </div>

        {/* Form */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="nickname">ชื่อเล่นในทีม *</Label>
            <Input
              id="nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="เช่น บอม"
              className="h-12 text-base"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">เบอร์โทรของคุณ</Label>
            <Input
              id="phone"
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08X-XXX-XXXX"
              className="h-12 text-base"
            />
          </div>

          {/* พื้นที่รับผิดชอบ — chip multi-select */}
          {amphoes.length > 0 && (
            <div className="space-y-1.5">
              <Label>พื้นที่รับผิดชอบ</Label>
              <div className="flex flex-wrap gap-2">
                {amphoes.map((a) => {
                  const selected = selectedAreas.includes(a)
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleArea(a)}
                      className={`h-9 px-3 rounded-full text-sm font-medium border transition-colors ${
                        selected
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-foreground border-input hover:bg-muted'
                      }`}
                    >
                      {a}
                    </button>
                  )
                })}
              </div>
              {selectedAreas.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  เลือก {selectedAreas.length} พื้นที่: {selectedAreas.join(', ')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Submit */}
        <Button
          onClick={handleSubmit}
          disabled={submitting || !nickname.trim()}
          size="xl"
          className="w-full"
        >
          {submitting ? 'กำลังส่ง...' : 'ส่งให้แอดมินอนุมัติ'}
        </Button>
      </div>
    </div>
  )
}
