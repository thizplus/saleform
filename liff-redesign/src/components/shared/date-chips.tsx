import * as React from 'react'
import { CalendarDays } from 'lucide-react'
import { cn } from 'cn'
import { Calendar } from '@/components/ui/calendar'
import { addDays, today } from '@/lib/data'
import { daysFromToday, relDay, shortDay } from '@/lib/fmt'

const QUICK = [
  { label: 'พรุ่งนี้', days: 1 },
  { label: '3 วัน', days: 3 },
  { label: '1 สัปดาห์', days: 7 },
  { label: '2 สัปดาห์', days: 14 },
  { label: '1 เดือน', days: 30 },
]

/** เลือกวันนัดด้วยปุ่มลัด + ปฏิทินเปิดในหน้า (ไม่เด้ง popup) */
export function DateChips({ value, onChange }: { value: Date | null; onChange: (d: Date) => void }) {
  const [open, setOpen] = React.useState(false)
  const isQuick = value && QUICK.some((q) => daysFromToday(value) === q.days)
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => {
          const on = !!value && daysFromToday(value) === q.days
          return (
            <button key={q.days} type="button" onClick={() => { onChange(addDays(today(), q.days)); setOpen(false) }}
              className={cn('h-10 rounded-full border px-4 text-sm active:scale-[0.97]',
                on ? 'border-primary bg-primary font-bold text-primary-foreground' : 'border-border')}>
              {q.label}
            </button>
          )
        })}
        <button type="button" onClick={() => setOpen((o) => !o)}
          className={cn('flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm',
            value && !isQuick ? 'border-primary bg-primary font-bold text-primary-foreground' : 'border-border', open && 'ring-2 ring-ring/30')}>
          <CalendarDays className="size-4" /> เลือกวัน
        </button>
      </div>
      {value && (
        <p className="text-sm">
          นัดครั้งถัดไป <b className="num">{shortDay(value)}</b> <span className="text-muted-foreground">({relDay(value)})</span>
        </p>
      )}
      {open && (
        <div className="flex justify-center rounded-2xl border p-2">
          <Calendar mode="single" selected={value ?? undefined} defaultMonth={value ?? today()}
            disabled={{ before: addDays(today(), 1) }}
            onSelect={(d) => { if (d) { onChange(d); setOpen(false) } }} />
        </div>
      )}
    </div>
  )
}
