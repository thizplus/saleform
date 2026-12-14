import { useState } from 'react'
import { Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusLayout, BottomBar } from '@/components/shared'
import { useAuthStore } from '@/stores/auth'
import { authService } from '../service'
import { closeLiff } from '@/lib/liff-helpers'

interface PendingPageProps {
  onApproved: () => void
}

/** L2 — รอแอดมินอนุมัติ */
export function PendingPage({ onApproved }: PendingPageProps) {
  const profile = useAuthStore((s) => s.profile)
  const updateProfile = useAuthStore((s) => s.updateProfile)
  const [checking, setChecking] = useState(false)

  async function handleCheck() {
    setChecking(true)
    try {
      const data = await authService.refreshProfile()
      updateProfile(data.profile)
      if (data.profile.status === 'active') onApproved()
    } catch { /* ignore */ }
    finally { setChecking(false) }
  }

  return (
    <StatusLayout
      icon={Clock}
      tone="primary"
      title="ส่งข้อมูลแล้ว · รอแอดมินอนุมัติ"
      footer={
        <BottomBar>
          <Button onClick={handleCheck} disabled={checking} size="lg" className="flex-[2]">
            {checking ? 'กำลังตรวจสอบ...' : 'ตรวจสอบสถานะ'}
          </Button>
          <Button onClick={() => closeLiff()} variant="ghost" size="lg" className="flex-1">
            ปิด
          </Button>
        </BottomBar>
      }
    >
      {/* Info rows */}
      {profile && (
        <div className="w-full max-w-xs space-y-0 border-t border-b border-divider divide-y divide-divider">
          <div className="flex items-center gap-3 py-3">
            {profile.pictureUrl && <img src={profile.pictureUrl} alt="" className="size-10 rounded-full" />}
            <div>
              <p className="text-sm font-medium">{profile.nickname}</p>
              <p className="text-xs text-muted-foreground">{profile.displayName}</p>
            </div>
          </div>
          {profile.phone && (
            <div className="flex justify-between py-3 text-sm">
              <span className="text-muted-foreground">เบอร์โทร</span>
              <span className="font-medium num">{profile.phone}</span>
            </div>
          )}
          {profile.area && (
            <div className="flex justify-between py-3 text-sm">
              <span className="text-muted-foreground">พื้นที่</span>
              <span className="font-medium">{profile.area}</span>
            </div>
          )}
        </div>
      )}
    </StatusLayout>
  )
}
