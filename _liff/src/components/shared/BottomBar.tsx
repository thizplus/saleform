import { cn } from 'cn'

interface BottomBarProps {
  children: React.ReactNode
  /** บรรทัดเหนือปุ่ม เช่น "ยังขาด [ป้าย]" */
  hint?: React.ReactNode
  className?: string
}

/** แถบปุ่มติดล่างจอ — พื้นขาว เส้นบน เงา + safe-area */
export function BottomBar({ children, hint, className }: BottomBarProps) {
  return (
    <div className={cn(
      'fixed bottom-0 left-0 right-0 z-40 bg-card border-t border-border',
      'shadow-[0_-6px_16px_rgba(0,0,0,0.05)]',
      'px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]',
      className
    )}>
      {hint && <div className="mb-2 text-center">{hint}</div>}
      <div className="flex gap-2">
        {children}
      </div>
    </div>
  )
}
