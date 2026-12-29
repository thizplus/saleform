import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { apiErrorMessage } from '@/lib/api-error'
import { customerService, type ImportPlan } from '../service'

interface Props {
  file: File
  plan: ImportPlan
  onClose: () => void
  onImported: () => void
}

/** ตรวจไฟล์ลูกค้าก่อนนำเข้า — กันนำไฟล์ของ Express อื่นมาทับ เพราะรหัสลูกค้าซ้ำกันได้ */
export function ImportConfirmDialog({ file, plan, onClose, onImported }: Props) {
  const [confirmed, setConfirmed] = React.useState(false)
  const importFile = useMutation({
    mutationFn: () => customerService.importXLSX(file, plan.expressSourceId),
    onSuccess: (r) => {
      toast.success(`นำเข้า ${plan.expressName} สำเร็จ — ใหม่ ${r.created} / อัปเดต ${r.updated}`)
      onImported()
    },
    onError: (err) => toast.error(apiErrorMessage(err, 'นำเข้าไม่สำเร็จ')),
  })
  const suspicious = plan.warnings.length > 0
  const stats = [
    { label: 'ลูกค้าใหม่', value: plan.created },
    { label: 'มีอยู่แล้ว', value: plan.updated },
    { label: 'ชื่อเปลี่ยน', value: plan.renamed },
    { label: 'เบอร์เปลี่ยน', value: plan.phoneChanged },
  ]

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !importFile.isPending) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>นำเข้าลูกค้าเข้า {plan.expressName}</DialogTitle>
          <DialogDescription className="break-all">
            {file.name} · {plan.total.toLocaleString()} ราย
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto">
          {suspicious && (
            <ul className="space-y-1.5 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
              {plan.warnings.map((w) => (
                <li key={w} className="flex gap-2">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" /><span>{w}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="rounded-lg border px-3 py-2">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="num text-lg font-bold">{s.value.toLocaleString()}</p>
              </div>
            ))}
          </div>

          {plan.changes.length > 0 && (
            <section className="space-y-2">
              <Label>
                ชื่อเดิมที่จะถูกแทน
                {plan.renamed > plan.changes.length && ` (แสดง ${plan.changes.length} จาก ${plan.renamed.toLocaleString()} ราย)`}
              </Label>
              <div className="max-h-56 divide-y overflow-y-auto rounded-lg border">
                {plan.changes.map((c) => (
                  <div key={c.code} className="flex gap-3 px-3 py-2 text-sm">
                    <span className="w-14 shrink-0 font-mono text-xs leading-5 text-muted-foreground">{c.code}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-muted-foreground line-through">{c.oldName}</p>
                      <p>{c.newName || <span className="text-destructive">ไม่มีชื่อในไฟล์ (ชื่อจะหายไป)</span>}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {suspicious && (
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox className="mt-0.5" checked={confirmed} onCheckedChange={(v) => setConfirmed(!!v)} />
              ตรวจแล้วว่าเป็นไฟล์ของ {plan.expressName} และยอมให้แทนข้อมูลเดิม
            </label>
          )}
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={importFile.isPending} />}>ยกเลิก</DialogClose>
          <Button onClick={() => importFile.mutate()} disabled={importFile.isPending || (suspicious && !confirmed)}>
            {importFile.isPending ? 'กำลังนำเข้า...' : `นำเข้า ${plan.expressName}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
