import { cn } from 'cn'

interface InfoRowProps {
  label: string
  value: string
  valueClass?: string
  /** backward compat — icon ไม่แสดงแล้วตาม design ใหม่ */
  icon?: unknown
}

/** KeyValueRow — label เทาซ้าย, ค่าขวา, คั่นเส้น divider, ไม่มี icon */
export function InfoRow({ label, value, valueClass }: InfoRowProps) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-divider last:border-b-0 px-0">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className={cn('text-sm font-medium text-right', valueClass)}>{value}</span>
    </div>
  )
}
