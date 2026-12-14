import logoSrc from '@/assets/logo-upsteel.jpg'
import { cn } from 'cn'

interface HeroHeaderProps {
  children?: React.ReactNode
  subtitle?: string
  className?: string
}

/** หัวกรมท่า + โลโก้ UP STEEL — ใช้ที่ 03, 06, 07, 16 */
export function HeroHeader({ children, subtitle, className }: HeroHeaderProps) {
  return (
    <div className={cn('bg-primary text-primary-foreground px-4 pb-4 pt-3', className)}>
      <div className={cn('flex items-center gap-2.5', children && 'mb-3')}>
        <img
          src={logoSrc}
          alt="UP STEEL"
          className="size-9 rounded-lg object-cover"
        />
        <div>
          <span className="text-[13px] font-bold tracking-[.04em] text-white block">
            UP STEEL SALES TEAM
          </span>
          {subtitle && (
            <span className="text-[11px] text-[#C9D6EA] block">{subtitle}</span>
          )}
        </div>
      </div>
      {children}
    </div>
  )
}
