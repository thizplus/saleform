import logoSrc from '@/assets/logo-upsteel.jpg'
import { cn } from 'cn'

interface HeroHeaderProps {
  children?: React.ReactNode
  className?: string
}

/** หัวกรมท่า + โลโก้ UP STEEL — ใช้ที่ 03, 06, 07, 16 */
export function HeroHeader({ children, className }: HeroHeaderProps) {
  return (
    <div className={cn('bg-primary text-primary-foreground px-4 pb-4 pt-3', className)}>
      <div className="flex items-center gap-2.5 mb-3">
        <img
          src={logoSrc}
          alt="UP STEEL"
          className="size-9 rounded-lg object-cover"
        />
        <span className="text-[13px] font-bold tracking-[.04em] text-white">
          UP STEEL SALES TEAM
        </span>
      </div>
      {children}
    </div>
  )
}
