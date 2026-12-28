import * as React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MessagesSquare } from 'lucide-react'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useLineGroups } from '@/features/groups'
import { useFilters } from '@/lib/filters'
import { useGroupFilter } from '@/stores/group-filter'

const ALL = '__all'

/** หน้าที่ข้อมูลไม่แยกตามกลุ่ม (หรือมีตัวเลือกของตัวเอง) */
const NO_GROUP_PAGES = ['customers', 'daily-summary', 'groups', 'express', 'options', 'users']

/** เลือกดูข้อมูลเฉพาะกลุ่ม — แสดงเมื่อมีมากกว่า 1 กลุ่ม */
export function GroupSwitcher() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const { setRepId } = useFilters()
  const { groupId, setGroupId } = useGroupFilter()
  const { data: groups } = useLineGroups()

  // กลุ่มที่เคยเลือกถูกลบ หรือเหลือกลุ่มเดียวจนไม่มีตัวเลือกให้เปลี่ยนกลับ
  const missing = !!groups && !!groupId && (groups.length < 2 || !groups.some((g) => g.id === groupId))
  React.useEffect(() => {
    if (missing) setGroupId(null)
  }, [missing, setGroupId])

  if (!groups || groups.length < 2 || NO_GROUP_PAGES.includes(pathname.split('/')[1] ?? '')) return null

  function change(value: string | null) {
    // เซลล์และเลขหน้าที่เลือกไว้เป็นของกลุ่มเดิม
    setRepId(null)
    const params = new URLSearchParams(search)
    params.delete('repId')
    params.delete('page')
    navigate({ pathname, search: params.toString() }, { replace: true })
    setGroupId(!value || value === ALL ? null : value)
  }

  const items = [
    { value: ALL, label: 'ทุกกลุ่ม' },
    ...groups.map((g) => ({ value: g.id, label: g.groupName || 'ไม่มีชื่อกลุ่ม' })),
  ]
  return (
    <Select items={items} value={groupId ?? ALL} onValueChange={change}>
      <SelectTrigger className="ml-auto max-w-52 gap-2" aria-label="เลือกกลุ่มที่ดู">
        <MessagesSquare className="size-4 shrink-0 text-muted-foreground" />
        <SelectValue className="truncate" />
      </SelectTrigger>
      <SelectContent align="end">
        {items.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
