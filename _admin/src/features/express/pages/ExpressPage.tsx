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
import type { ExpressSource } from '../service'

export function ExpressPage() {
  const { data: sources, isLoading, isError } = useExpressSources()
  const create = useCreateExpress()
  const update = useUpdateExpress()

  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<ExpressSource | null>(null)
  const [name, setName] = React.useState('')
  const saving = create.isPending || update.isPending
  const defaultName = sources?.find((s) => s.isDefault)?.name

  function openDialog(source: ExpressSource | null) {
    setEditing(source)
    setName(source?.name ?? '')
    setOpen(true)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const value = name.trim()
    if (!value || saving) return
    const options = {
      onSuccess: () => {
        toast.success(editing ? 'บันทึกแล้ว' : 'เพิ่ม Express แล้ว')
        setOpen(false)
      },
      onError: (err: unknown) => toast.error(apiErrorMessage(err, 'บันทึกไม่สำเร็จ')),
    }
    if (editing) update.mutate({ id: editing.id, data: { name: value } }, options)
    else create.mutate(value, options)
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

      {(sources?.length ?? 0) > 1 && (
        <p className="rounded-lg border bg-muted/50 px-4 py-3 text-sm">
          ตอนนี้ยังเลือก Express ตอนอัปโหลดบิลไม่ได้ ทุกไฟล์จะเข้า <b>{defaultName}</b> — อย่าเพิ่งอัปไฟล์ของชุดอื่น
        </p>
      )}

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
                  {s.isDefault && <Badge variant="secondary">ใช้อัปโหลดบิลอยู่</Badge>}
                  {!s.isActive && <Badge variant="outline">ปิดใช้งาน</Badge>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {s.billCount > 0 ? `ไฟล์บิล ${s.billCount} วัน · ล่าสุด ${formatThaiDate(s.lastBillDate)}` : 'ยังไม่มีไฟล์บิล'}
                </p>
              </div>
              <Button variant="ghost" size="icon-sm" aria-label={`แก้ชื่อ ${s.name}`} onClick={() => openDialog(s)}>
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
              <DialogTitle>{editing ? 'แก้ชื่อ Express' : 'เพิ่ม Express'}</DialogTitle>
              <DialogDescription>ตั้งชื่อให้แอดมินแยกออกว่าไฟล์มาจากชุดไหน</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="express-name">ชื่อ</Label>
              <Input id="express-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น Express 2" autoFocus />
            </div>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>ยกเลิก</DialogClose>
              <Button type="submit" disabled={!name.trim() || saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
