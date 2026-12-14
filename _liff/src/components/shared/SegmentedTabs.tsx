import { cn } from 'cn'

interface Tab {
  value: string
  label: string
  count?: number
}

interface SegmentedTabsProps {
  tabs: Tab[]
  value: string
  onChange: (value: string) => void
  className?: string
}

/** SegmentedTabs — ราง muted มุม 10px, เลือก = ขาว + เงา */
export function SegmentedTabs({ tabs, value, onChange, className }: SegmentedTabsProps) {
  return (
    <div className={cn('flex p-1 bg-muted rounded-[10px] gap-0.5', className)}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={cn(
            'flex-1 h-10 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-1.5',
            value === tab.value
              ? 'bg-white shadow-[0_1px_2px_rgba(0,0,0,0.08)] text-foreground font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {tab.label}
          {tab.count != null && (
            <span className={cn(
              'text-xs rounded-[6px] px-1.5 py-0.5 min-w-[20px] text-center font-semibold',
              value === tab.value
                ? 'bg-primary text-white'
                : 'bg-muted-foreground/20 text-muted-foreground'
            )}>
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
