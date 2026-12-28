import { Link } from 'react-router-dom'
import { Clock } from 'lucide-react'
import { useLineGroups } from '@/features/groups'
import { useAuthStore } from '@/stores/auth'

/** กลุ่มของ Express นี้รับสรุปอัตโนมัติกี่โมง — ตั้งค่าที่หน้ากลุ่ม LINE */
export function AutoSendStatus({ expressId }: { expressId: string }) {
  const { data: groups } = useLineGroups()
  const isAdmin = useAuthStore((s) => s.user?.role === 'admin')
  if (!groups) return null

  const mine = groups.filter((g) => g.expressSourceId === expressId && !g.leftAt)
  const status = (g: (typeof mine)[number]) =>
    !g.notifyEnabled ? 'ปิดแจ้งเตือน' : g.summaryTime ? `ส่งอัตโนมัติ ${g.summaryTime} น.` : 'ส่งเองเท่านั้น'

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border px-4 py-3 text-sm">
      <Clock className="size-4 text-muted-foreground" />
      {mine.length === 0 && <span className="text-muted-foreground">ยังไม่มีกลุ่ม LINE ที่ใช้ Express นี้</span>}
      {mine.map((g) => (
        <span key={g.id}>{g.groupName || 'ไม่มีชื่อกลุ่ม'}: <span className="text-muted-foreground">{status(g)}</span></span>
      ))}
      {isAdmin && <Link to="/groups" className="ml-auto text-primary hover:underline">ตั้งค่ากลุ่ม</Link>}
    </div>
  )
}
