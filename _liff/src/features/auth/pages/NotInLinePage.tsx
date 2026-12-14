import { MessageSquareWarning } from 'lucide-react'
import { StatusLayout } from '@/components/shared'

/** เปิดนอกแอป LINE */
export function NotInLinePage() {
  return (
    <StatusLayout
      icon={MessageSquareWarning}
      tone="primary"
      title="เปิดจากกลุ่ม LINE"
      description="กรุณาเปิดลิงก์นี้จากกลุ่ม LINE ของทีม"
    />
  )
}
