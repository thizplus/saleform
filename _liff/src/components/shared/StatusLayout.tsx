import logoSrc from '@/assets/logo-upsteel.jpg'
import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'

interface StatusLayoutProps {
  icon: LucideIcon
  tone?: 'primary' | 'muted'
  title: string
  description?: string
  children?: React.ReactNode
  footer?: React.ReactNode
}

/** Layout สำหรับหน้า 02-05: หัวกรมท่า + เนื้อหากลางจอ + footer */
export function StatusLayout({ icon: Icon, tone = 'primary', title, description, children, footer }: StatusLayoutProps) {
  return (
    <div className="min-h-dvh flex flex-col bg-card">
      {/* Header กรมท่า + โลโก้ */}
      <div className="bg-primary px-4 py-3 flex items-center gap-2.5">
        <img
          src={logoSrc}
          alt="UP STEEL"
          className="size-9 rounded-lg object-cover"
        />
        <span className="text-[13px] font-bold tracking-[.04em] text-white">
          UP STEEL SALES TEAM
        </span>
      </div>

      {/* เนื้อหากลางจอ */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 gap-4">
        <div className={cn(
          'size-[72px] rounded-full flex items-center justify-center',
          tone === 'primary' ? 'bg-primary' : 'bg-muted-foreground'
        )}>
          <Icon className="size-8 text-white" />
        </div>
        <div className="text-center space-y-2">
          <h2 className="text-xl font-bold">{title}</h2>
          {description && (
            <p className="text-[15px] text-muted-foreground">{description}</p>
          )}
        </div>
        {children}
      </div>

      {/* Footer */}
      {footer}
    </div>
  )
}
