import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import logoSrc from '@/assets/logo-upsteel.jpg'
import type { BootstrapStatus } from '../useBootstrapAuth'

interface LoadingPageProps {
  status: BootstrapStatus
  onRetry: () => void
}

/** L0 — Splash / กำลังเข้าสู่ระบบ (พื้นกรมท่าเต็มจอ) */
export function LoadingPage({ status, onRetry }: LoadingPageProps) {
  return (
    <div className="min-h-dvh flex flex-col items-center bg-primary text-white">
      {/* โลโก้ + ชื่อระบบ — กลางจอ */}
      <div className="flex-1 flex flex-col items-center justify-center gap-4">
        <img
          src={logoSrc}
          alt="UP STEEL"
          className="w-28 h-28 rounded-2xl object-cover shadow-lg"
        />
        <div className="text-center">
          <p className="text-lg font-bold tracking-wide">
            UP STEEL{' '}
            <span className="text-[#F79A5B]">SALES TEAM</span>
          </p>
          <p className="text-sm text-white/50 mt-1">ระบบรายงานหน้างาน</p>
        </div>
      </div>

      {/* สถานะ — ชิดล่าง */}
      <div className="w-full max-w-xs px-6 pb-14">
        {status === 'slow' ? (
          <div className="text-center space-y-3">
            <p className="text-sm text-white/60">เชื่อมต่อช้า</p>
            <Button variant="inverse" size="lg" onClick={onRetry} className="w-full">
              ลองอีกครั้ง
            </Button>
          </div>
        ) : status === 'error' ? (
          <div className="text-center space-y-3">
            <p className="text-base font-bold">เข้าสู่ระบบไม่สำเร็จ</p>
            <p className="text-sm text-white/60">ปิดแล้วเปิดใหม่จากกลุ่ม LINE หรือกดลองอีกครั้ง</p>
            <Button variant="inverse" size="lg" onClick={onRetry} className="w-full">
              ลองอีกครั้ง
            </Button>
          </div>
        ) : (
          <div className="text-center space-y-3">
            <Loader2 className="size-7 animate-spin mx-auto text-white/70" strokeWidth={2.5} />
            <p className="text-sm text-white/60">กำลังเข้าสู่ระบบ...</p>
          </div>
        )}
      </div>
    </div>
  )
}
