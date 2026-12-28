import * as React from 'react'
import { Pencil, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Empty, PageHeader } from '@/components/shared'
import { apiErrorMessage } from '@/lib/api-error'
import { formatThaiDate } from '@/lib/format-th'
import { useCreateExpress, useExpressSources, useUpdateExpress } from '../hooks'
import type { ExpressInput, ExpressSource } from '../service'

const EMPTY: ExpressInput = { name: '', storePrefix: '1', specialPrefix: '3' }

export function ExpressPage() {
  const { data: sources, isLoading, isError } = useExpressSources()
  const create = useCreateExpress()
  const update = useUpdateExpress()

  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<ExpressSource | null>(null)
  const [form, setForm] = React.useState<ExpressInput>(EMPTY)
  const saving = create.isPending || update.isPending

  function openDialog(source: ExpressSource | null) {
    setEditing(source)
    setForm(source ? { name: source.name, storePrefix: source.storePrefix, specialPrefix: source.specialPrefix } : EMPTY)
    setOpen(true)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const data = { ...form, name: form.name.trim() }
    if (!data.name || saving) return
    const options = {
      onSuccess: () => {
        toast.success(editing ? 'บันทึกแล้ว' : 'เพิ่ม Express แล้ว')
        setOpen(false)
      },
      onError: (err: unknown) => toast.error(apiErrorMessage(err, 'บันทึกไม่สำเร็จ')),
    }
    if (editing) update.mutate({ id: editing.id, data }, options)
    else create.mutate(data, options)
  }

  function toggleActive(source: ExpressSource, isActive: boolean) {
    update.mutate({ id: source.id, data: { isActive } }, {
      onSuccess: () => toast.success(isActive ? 'เปิดใช้งานแล้ว' : 'ปิดใช้งานแล้ว'),
      onError: (err) => toast.error(apiErrorMessage(err, 'บันทึกไม่สำเร็จ')),
    })
  }

  return (
    <>
      <PageHeader title="Express" description="โปรแกรม Express แต่ละชุดมีไฟล์บิล ยอดขาย และรหัสลูกค้าของตัวเอง">
        <Button onClick={() => openDialog(null)}><Plus className="size-4" />เพิ่ม Express</Button>
      </PageHeader>

      {isLoading ? (
        <Skeleton className="h-16 rounded-lg border" />
      ) : isError ? (
        <Empty>โหลดรายการไม่สำเร็จ ลองรีเฟรชหน้า</Empty>
      ) : !sources?.length ? (
        <Empty>ยังไม่มี Express</Empty>
      ) : (
        <div className="divide-y rounded-lg border">
          {sources.map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{s.name}</span>
                  {!s.isActive && <Badge variant="outline">ปิดใช้งาน</Badge>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {s.billCount > 0 ? `ไฟล์บิล ${s.billCount} วัน · ล่าสุด ${formatThaiDate(s.lastBillDate)}` : 'ยังไม่มีไฟล์บิล'}
                </p>
              </div>
              <Button variant="ghost" size="icon-sm" aria-label={`แก้ไข ${s.name}`} onClick={() => openDialog(s)}>
                <Pencil className="size-3.5" />
              </Button>
              <Switch
                checked={s.isActive}
                disabled={update.isPending}
                onCheckedChange={(v) => toggleActive(s, v)}
                aria-label={`เปิดใช้งาน ${s.name}`}
              />
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{editing ? 'แก้ไข Express' : 'เพิ่ม Express'}</DialogTitle>
              <DialogDescription>ตั้งชื่อให้แอดมินแยกออกว่าไฟล์มาจากชุดไหน</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="express-name">ชื่อ</Label>
              <Input id="express-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="เช่น Express 2" autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="express-store">รหัสหน้าร้านขึ้นต้นด้วย</Label>
                <Input id="express-store" inputMode="numeric" maxLength={3} value={form.storePrefix} onChange={(e) => setForm({ ...form, storePrefix: e.target.value })} placeholder="ไม่มี" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="express-special">กรณีพิเศษขึ้นต้นด้วย</Label>
                <Input id="express-special" inputMode="numeric" maxLength={3} value={form.specialPrefix} onChange={(e) => setForm({ ...form, specialPrefix: e.target.value })} placeholder="ไม่มี" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">ใช้แยกยอดหน้าร้านและกรณีพิเศษออกจากเซลล์ในข้อความสรุป</p>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>ยกเลิก</DialogClose>
              <Button type="submit" disabled={!form.name.trim() || saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
