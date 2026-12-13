import type { LucideIcon } from 'lucide-react'

interface InfoRowProps {
  icon: LucideIcon
  label: string
  value: string
  valueClass?: string
}

export function InfoRow({ icon: Icon, label, value, valueClass }: InfoRowProps) {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5">
      <Icon className="size-4 text-muted-foreground shrink-0" />
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className={`text-sm font-medium ml-auto text-right ${valueClass || ''}`}>{value}</span>
    </div>
  )
}
