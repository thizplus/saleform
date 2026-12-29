import { MessagesSquare } from 'lucide-react'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useFilters } from '@/lib/filters'
import { useGroupFilter } from '@/stores/group-filter'
import { useLineGroups } from '../hooks'

const ALL = '__all'

/** ตัวกรองกลุ่ม LINE — ใช้ค่าเดียวกันทุกหน้า แสดงเมื่อมีมากกว่า 1 กลุ่ม */
export function GroupSelect({ onChange, label }: {
  /** ล้างตัวกรองของหน้าที่ผูกกับกลุ่มเดิม เช่น เซลล์ เลขหน้า */
  onChange?: () => void
  /** ข้อความเหนือช่อง สำหรับหน้าที่ตัวกรองอื่นมีหัวข้อกำกับ */
  label?: string
}) {
  const { setRepId } = useFilters()
  const { groupId, setGroupId } = useGroupFilter()
  const { data: groups } = useLineGroups()

  if (!groups || groups.length < 2) return null

  const items = [
    { value: ALL, label: 'ทุกกลุ่ม' },
    ...groups.map((g) => ({ value: g.id, label: g.groupName || 'ไม่มีชื่อกลุ่ม' })),
  ]

  function change(value: string | null) {
    setRepId(null)
    setGroupId(!value || value === ALL ? null : value)
    onChange?.()
  }

  const select = (
    <Select items={items} value={groupId ?? ALL} onValueChange={change}>
      <SelectTrigger className="h-9 min-w-36 max-w-56 gap-2 data-[size=default]:h-9" aria-label="กลุ่ม LINE">
        <MessagesSquare className="size-4 shrink-0 text-muted-foreground" />
        <SelectValue className="truncate" />
      </SelectTrigger>
      <SelectContent>
        {items.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
  if (!label) return select
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] text-muted-foreground font-medium leading-none">{label}</span>
      {select}
    </div>
  )
}
