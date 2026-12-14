import { Badge } from '@/components/ui/badge'
import { formatRelativeDay, getOverdueDays } from '@/lib/format-th'

type SiteStatus = 'following' | 'won' | 'lost' | 'cancelled'

interface StatusBadgeProps {
  status: SiteStatus | string
  /** วันนัดติดตาม — ใช้คำนวณ today/overdue/future */
  nextFollowUpDate?: string | null
  className?: string
}

/**
 * ป้ายสถานะ — พื้นเข้มตัวขาว, 6px radius, 22px height
 */
export function StatusBadge({ status, nextFollowUpDate, className }: StatusBadgeProps) {
  // จบได้
  if (status === 'won') {
    return (
      <Badge variant="success" className={className}>
        จบได้
      </Badge>
    )
  }

  // จบที่อื่น
  if (status === 'lost') {
    return (
      <Badge variant="danger" className={className}>
        จบที่อื่น
      </Badge>
    )
  }

  // ยกเลิก
  if (status === 'cancelled') {
    return (
      <Badge variant="neutral" className={className}>
        ยกเลิก
      </Badge>
    )
  }

  // ตามต่อ — แยกตามวันนัด
  if (status === 'following' && nextFollowUpDate) {
    const overdue = getOverdueDays(nextFollowUpDate)
    const relative = formatRelativeDay(nextFollowUpDate)

    // เลยกำหนด
    if (overdue > 0) {
      return (
        <Badge variant="danger" className={className}>
          เลย {overdue} วัน
        </Badge>
      )
    }

    // วันนี้
    if (overdue === 0) {
      return (
        <Badge variant="today" className={className}>
          นัดวันนี้
        </Badge>
      )
    }

    // อนาคต
    return (
      <Badge variant="info" className={className}>
        กำลังติดตาม
      </Badge>
    )
  }

  // fallback: ตามต่อ (ไม่มีวันนัด)
  return (
    <Badge variant="info" className={className}>
      กำลังติดตาม
    </Badge>
  )
}
