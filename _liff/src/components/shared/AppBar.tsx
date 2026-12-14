import { ChevronLeft } from 'lucide-react'
import { useNavigate } from 'react-router'
import { cn } from 'cn'

interface AppBarProps {
  title: string
  subtitle?: string
  onBack?: () => void
  right?: React.ReactNode
  className?: string
}

/** AppBar ขาว 56px — ปุ่ม <- + ชื่อ + ช่องขวา */
export function AppBar({ title, subtitle, onBack, right, className }: AppBarProps) {
  const navigate = useNavigate()
  const handleBack = onBack ?? (() => navigate(-1))

  return (
    <header className={cn('sticky top-0 z-30 flex items-center h-14 bg-card border-b border-border px-1', className)}>
      <button
        type="button"
        onClick={handleBack}
        className="size-11 flex items-center justify-center shrink-0"
      >
        <ChevronLeft className="size-5" />
      </button>

      <div className="flex-1 min-w-0 px-1">
        <p className="text-[17px] font-semibold truncate">{title}</p>
        {subtitle && (
          <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
        )}
      </div>

      {right && <div className="shrink-0 pr-2">{right}</div>}
    </header>
  )
}
