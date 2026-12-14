import { cn } from 'cn'

interface ChoiceChipProps {
  selected: boolean
  onClick: () => void
  children: React.ReactNode
  className?: string
}

/** ChoiceChip — 40px สูง, 10px radius, เลือก = กรอบกรมท่า 1.5px + ตัวกรมท่า */
export function ChoiceChip({ selected, onClick, children, className }: ChoiceChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'h-10 px-3.5 rounded-[10px] text-sm transition-all border',
        selected
          ? 'border-primary border-[1.5px] text-primary font-semibold'
          : 'border-border text-foreground bg-white',
        className
      )}
    >
      {children}
    </button>
  )
}
