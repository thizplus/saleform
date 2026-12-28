import * as React from 'react'
import { TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { apiErrorMessage } from '@/lib/api-error'
import { fmt, thaiLongDate } from '../format'
import { useUploadBill } from '../hooks'
import type { BillPlanCode, BillUploadPlan, BillUploadResponse } from '../service'

const NO_SEND = '__no_send'

const initialChoice = (c: BillPlanCode) => (c.noSend ? NO_SEND : (c.lineGroupId ?? ''))

interface Props {
  file: File
  plan: BillUploadPlan
  /** วันที่ที่เปิดอยู่ในปฏิทิน (YYYY-MM-DD) */
  selectedDate?: string
  onClose: () => void
  onUploaded: (bill: BillUploadResponse) => void
}

/** ตรวจไฟล์ก่อนบันทึก: วันที่ ยอด กลุ่มของแต่ละรหัส และกลุ่มที่จะได้รับแจ้งเตือน */
export function UploadConfirmDialog({ file, plan, selectedDate, onClose, onUploaded }: Props) {
  const upload = useUploadBill()
  // เฉพาะรหัสที่ไม่ใช่เซลล์ — รหัสของเซลล์ไปตามกลุ่มของเซลล์เอง
  const others = plan.codes.filter((c) => !c.repName)
  const [choices, setChoices] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(others.map((c) => [c.rawCode, initialChoice(c)])),
  )
  const [skipped, setSkipped] = React.useState<string[]>([])

  const options = [
    ...plan.groups.map((g) => ({ value: g.id, label: g.name })),
    { value: NO_SEND, label: 'ไม่ส่งเข้ากลุ่ม' },
  ]
  const groupName = (id: string | null) => plan.groups.find((g) => g.id === id)?.name ?? '-'

  const usedGroups = new Set(plan.codes.map((c) => (c.repName ? c.lineGroupId : choices[c.rawCode])))
  const notifiable = plan.groups.filter((g) => g.notifyEnabled && usedGroups.has(g.id))
  const missing = others.filter((c) => !choices[c.rawCode]).length

  const warnings = [...plan.warnings]
  if (selectedDate && selectedDate !== plan.billDate) {
    warnings.unshift(`ไฟล์นี้เป็นของวันที่ ${thaiLongDate(plan.billDate)} ไม่ใช่วันที่เลือกในปฏิทิน`)
  }

  function submit() {
    // ส่งเฉพาะที่แอดมินเปลี่ยน — ไฟล์ย้อนหลังจะได้ไม่ไปทับกลุ่มที่จำไว้ใช้กับไฟล์วันถัดไป
    const assignments = others
      .filter((c) => choices[c.rawCode] !== initialChoice(c))
      .map((c) => {
        const noSend = choices[c.rawCode] === NO_SEND
        return { rawCode: c.rawCode, noSend, lineGroupId: noSend ? '' : choices[c.rawCode] }
      })
    upload.mutate(
      { file, options: { expressSourceId: plan.expressSourceId, assignments, skipNotifyGroupIds: skipped } },
      {
        onSuccess: (bill) => {
          toast.success(`อัปโหลดสำเร็จ — ${bill.itemCount} พนักงาน, ยอดรวม ${fmt(bill.totalSales)} ฿`)
          onUploaded(bill)
        },
        onError: (err) => toast.error(apiErrorMessage(err, 'อัปโหลดไม่สำเร็จ')),
      },
    )
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !upload.isPending) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{plan.replaces ? 'แทนไฟล์เดิมของวันที่' : 'อัปโหลดบิลวันที่'} {thaiLongDate(plan.billDate)}</DialogTitle>
          <DialogDescription>
            {plan.expressName} · {plan.codes.length} พนักงาน · ยอดรวม <span className="num">{fmt(plan.totalSales)}</span> ฿
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-5 overflow-y-auto">
          {warnings.length > 0 && (
            <ul className="space-y-1.5 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
              {warnings.map((w) => (
                <li key={w} className="flex gap-2">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" /><span>{w}</span>
                </li>
              ))}
            </ul>
          )}

          <section className="space-y-2">
            <Label>ยอดของแต่ละคนเข้ากลุ่มไหน</Label>
            <div className="divide-y rounded-lg border">
              {plan.codes.map((c) => (
                <div key={c.rawCode} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{c.repName || c.rawName}</p>
                    <p className="text-xs text-muted-foreground num">/{c.rawCode} · {fmt(c.salesAmount)} ฿</p>
                  </div>
                  {c.repName ? (
                    <div className="max-w-44 text-right text-sm">
                      <p className="truncate">{groupName(c.lineGroupId)}</p>
                      {c.keptGroup && <p className="text-xs text-muted-foreground">กลุ่มเดิมของวันนั้น</p>}
                    </div>
                  ) : (
                    <Select
                      items={options}
                      value={choices[c.rawCode] || null}
                      onValueChange={(v) => setChoices((prev) => ({ ...prev, [c.rawCode]: v ?? '' }))}
                    >
                      <SelectTrigger className="w-44" aria-label={`กลุ่มของ ${c.rawName}`} aria-invalid={!choices[c.rawCode]}>
                        <SelectValue placeholder="เลือกกลุ่ม" />
                      </SelectTrigger>
                      <SelectContent>
                        {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              ))}
            </div>
            {others.length > 0 && (
              <p className="text-xs text-muted-foreground">
                รหัสที่ต้องเลือกเองคือหน้าร้าน หรือเซลล์ที่ยังไม่ได้ใส่รหัสพนักงาน — ระบบจำไว้ใช้ครั้งหน้า
              </p>
            )}
          </section>

          <section className="space-y-2">
            <Label>แจ้งในกลุ่มว่าอัปโหลดแล้ว</Label>
            {notifiable.length === 0 ? (
              <p className="text-sm text-muted-foreground">ไม่มีกลุ่มที่เปิดแจ้งเตือน</p>
            ) : notifiable.map((g) => (
              <label key={g.id} className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={!skipped.includes(g.id)}
                  onCheckedChange={(checked) =>
                    setSkipped((prev) => (checked ? prev.filter((id) => id !== g.id) : [...prev, g.id]))}
                />
                {g.name}
              </label>
            ))}
          </section>
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={upload.isPending} />}>ยกเลิก</DialogClose>
          <Button onClick={submit} disabled={missing > 0 || upload.isPending}>
            {upload.isPending ? 'กำลังบันทึก...' : missing > 0 ? `เลือกกลุ่มอีก ${missing} รหัส` : plan.replaces ? 'แทนไฟล์เดิม' : 'บันทึก'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
