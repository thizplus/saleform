import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useReps } from '@/features/analytics'
import { useExpressSources } from '@/features/express'
import { apiErrorMessage } from '@/lib/api-error'
import { isAdminRep } from '@/lib/rep'
import { useConfigureGroup } from '../hooks'
import type { LineGroup } from '../service'

const DEFAULT_TIME = '18:00'

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  group: LineGroup | null
  groups: LineGroup[]
}

/** เลือก Express เซลล์ และการแจ้งเตือนของกลุ่ม — เซลล์ 1 คนอยู่ได้กลุ่มเดียว เลือกแล้วจะย้ายมาจากกลุ่มเดิม */
export function GroupSettingsDialog({ open, onOpenChange, group, groups }: Props) {
  const { data: reps } = useReps()
  const { data: sources } = useExpressSources()
  const configure = useConfigureGroup()
  const [expressId, setExpressId] = React.useState('')
  const [selected, setSelected] = React.useState<string[]>([])
  const [notify, setNotify] = React.useState(false)
  const [autoSend, setAutoSend] = React.useState(false)
  const [time, setTime] = React.useState(DEFAULT_TIME)

  const groupId = group?.id
  React.useEffect(() => {
    if (open && groupId) {
      setSelected((reps ?? []).filter((r) => r.lineGroupId === groupId && !isAdminRep(r)).map((r) => r.id))
    }
  }, [open, groupId, reps])

  React.useEffect(() => {
    if (!open || !group) return
    setNotify(group.notifyEnabled)
    setAutoSend(!!group.summaryTime)
    setTime(group.summaryTime || DEFAULT_TIME)
  }, [open, group])

  // กลุ่มที่ยังไม่ได้เลือก: ถ้ามี Express ชุดเดียวเลือกให้เลย
  const currentExpress = group?.expressSourceId
  React.useEffect(() => {
    if (!open) return
    const active = (sources ?? []).filter((s) => s.isActive)
    setExpressId(currentExpress ?? (active.length === 1 ? active[0].id : ''))
  }, [open, groupId, currentExpress, sources])

  const expressItems = (sources ?? [])
    .filter((s) => s.isActive || s.id === currentExpress)
    .map((s) => ({ value: s.id, label: s.name }))

  // คนที่ปิดใช้งานแสดงเฉพาะที่ยังอยู่ในกลุ่มนี้ จะได้เอาออกได้
  const list = (reps ?? []).filter((r) => !isAdminRep(r) && (r.status === 'active' || r.lineGroupId === groupId))
  const groupName = (id: string) => groups.find((g) => g.id === id)?.groupName || 'กลุ่มอื่น'

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function handleSave() {
    if (!group || !expressId) return
    configure.mutate({ id: group.id, data: { expressSourceId: expressId, repIds: selected, notifyEnabled: notify, summaryTime: autoSend ? time : '' } }, {
      onSuccess: () => {
        toast.success('บันทึกการตั้งค่ากลุ่มแล้ว')
        onOpenChange(false)
      },
      onError: (err) => toast.error(apiErrorMessage(err, 'บันทึกไม่สำเร็จ')),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>ตั้งค่ากลุ่ม — {group?.groupName || 'ไม่มีชื่อกลุ่ม'}</DialogTitle>
          <DialogDescription>
            เซลล์ 1 คนอยู่ได้กลุ่มเดียว ใบงานย้ายตามเซลล์ ส่วนเช็คอินและยอดบิลเก่าอยู่กลุ่มเดิม
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>ใช้ Express ไหน *</Label>
          <Select items={expressItems} value={expressId || null} onValueChange={(v) => setExpressId(v ?? '')}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="เลือก Express" />
            </SelectTrigger>
            <SelectContent>
              {expressItems.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label>เซลล์ในกลุ่ม ({selected.length} คน)</Label>
          <p className="text-xs text-muted-foreground">ติ๊ก = ย้ายเข้ากลุ่มนี้และออกจากกลุ่มเดิม · ไม่ติ๊ก = ไม่อยู่ในกลุ่มนี้</p>
        </div>
        <div className="max-h-72 divide-y overflow-y-auto rounded-lg border">
          {list.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">ยังไม่มีเซลล์</p>}
          {list.map((r) => {
            const other = r.lineGroupId && r.lineGroupId !== groupId ? groupName(r.lineGroupId) : null
            return (
              <label key={r.id} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                <input
                  type="checkbox"
                  checked={selected.includes(r.id)}
                  onChange={() => toggle(r.id)}
                  className="size-4 rounded border-input accent-primary"
                />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {r.nickname || r.displayName}
                  {r.employeeCode && <span className="text-muted-foreground"> /{r.employeeCode}</span>}
                  {r.status !== 'active' && <span className="text-muted-foreground"> (ปิดใช้งาน)</span>}
                </span>
                {other && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {selected.includes(r.id) ? 'ย้ายจาก ' : 'อยู่ '}{other}
                  </span>
                )}
                {r.lineGroupId === groupId && !selected.includes(r.id) && (
                  <span className="shrink-0 text-xs text-destructive">เอาออก (จะไม่มีกลุ่ม)</span>
                )}
              </label>
            )
          })}
        </div>
        <div className="space-y-3 rounded-lg border p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label htmlFor="group-notify">แจ้งเตือนเข้ากลุ่มนี้</Label>
              <p className="text-xs text-muted-foreground">แจ้งเมื่ออัปโหลดบิล และรับสรุปเฉพาะยอดของกลุ่มนี้</p>
            </div>
            <Switch id="group-notify" checked={notify} onCheckedChange={setNotify} disabled={!!group?.leftAt && !notify} />
          </div>
          {notify && (
            <div className="flex min-h-9 items-center justify-between gap-3 border-t pt-3">
              <Label htmlFor="group-auto">ส่งสรุปอัตโนมัติทุกวัน</Label>
              <div className="flex items-center gap-3">
                {autoSend && <Input type="time" aria-label="เวลาส่งสรุป" value={time} onChange={(e) => setTime(e.target.value)} className="w-28" />}
                <Switch id="group-auto" checked={autoSend} onCheckedChange={setAutoSend} />
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>ยกเลิก</DialogClose>
          <Button onClick={handleSave} disabled={configure.isPending || !reps || !expressId || (autoSend && !time)}>
            {configure.isPending ? 'กำลังบันทึก...' : 'บันทึก'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
