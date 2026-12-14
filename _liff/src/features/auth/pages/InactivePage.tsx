import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusLayout, BottomBar } from '@/components/shared'
import { closeLiff } from '@/lib/liff-helpers'

/** L3 — บัญชีถูกปิดใช้งาน */
export function InactivePage() {
  return (
    <StatusLayout
      icon={Lock}
      tone="muted"
      title="บัญชีถูกปิดใช้งาน"
      description="ติดต่อแอดมินของทีมเพื่อขอเปิดใช้งานอีกครั้ง"
      footer={
        <BottomBar>
          <Button onClick={() => closeLiff()} variant="outline" size="lg" className="w-full">
            ปิด
          </Button>
        </BottomBar>
      }
    />
  )
}
