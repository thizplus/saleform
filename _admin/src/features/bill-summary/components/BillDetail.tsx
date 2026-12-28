import * as React from 'react'
import { Check, CircleAlert, Trash2, TriangleAlert, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { apiErrorMessage } from '@/lib/api-error'
import { fmt, thaiLongDate } from '../format'
import { useDeleteBill } from '../hooks'
import type { BillItemResponse, BillUploadResponse } from '../service'
import { GroupSendList } from './GroupSendList'
import { MessagePreview } from './MessagePreview'

interface Props {
  bill: BillUploadResponse
  /** กลุ่มที่เลือกดู (undefined = ทั้งไฟล์) */
  groupId?: string
  onGroupChange: (id?: string) => void
  onReplace: () => void
  replacing: boolean
}

export function BillDetail({ bill, groupId, onGroupChange, onReplace, replacing }: Props) {
  const deleteBill = useDeleteBill()
  const [deleteOpen, setDeleteOpen] = React.useState(false)

  const group = bill.groups.find((g) => g.id === groupId)
  const items = group ? bill.items.filter((i) => i.lineGroupId === group.id) : bill.items
  const totals = group ?? bill
  const unassigned = bill.items.filter((i) => !i.lineGroupId && !i.noSend)
  // ทั้งไฟล์เป็นของกลุ่มเดียว ไม่ต้องมีแท็บให้เลือก
  const split = bill.groups.some((g) => g.itemCount < bill.items.length)

  function handleDelete() {
    deleteBill.mutate(bill.id, {
      onSuccess: () => {
        toast.success('ลบแล้ว')
        setDeleteOpen(false)
      },
      onError: (err) => toast.error(apiErrorMessage(err, 'ลบไม่สำเร็จ')),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">{thaiLongDate(bill.billDate)}</h2>
          <p className="text-xs text-muted-foreground">ไฟล์: {bill.fileName}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onReplace} disabled={replacing}>
            <Upload className="size-3.5" />{replacing ? 'กำลังอ่านไฟล์...' : 'อัปไฟล์ใหม่แทน'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="size-3.5" />ลบ
          </Button>
        </div>
      </div>

      {unassigned.length > 0 && (
        <p className="flex gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <span>
            ยังไม่ได้เลือกกลุ่ม: {unassigned.map((i) => `${i.rawName} /${i.rawCode}`).join(', ')} — ยอดนี้ไม่ถูกส่งเข้ากลุ่มไหน
            กด "อัปไฟล์ใหม่แทน" แล้วเลือกไฟล์เดิมเพื่อเลือกกลุ่ม
          </span>
        </p>
      )}

      <GroupSendList bill={bill} />

      {split && (
        <div className="flex gap-1 overflow-x-auto border-b">
          {[{ id: undefined, name: 'ทั้งไฟล์' }, ...bill.groups].map((g) => (
            <button
              key={g.id ?? 'all'}
              type="button"
              onClick={() => onGroupChange(g.id)}
              className={cn('-mb-px shrink-0 border-b-2 px-3 py-2 text-sm',
                g.id === group?.id ? 'border-foreground font-bold' : 'border-transparent text-muted-foreground hover:text-foreground')}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}

      <Totals items={items} totalSales={totals.totalSales} profitPct={totals.profitPct} />

      <MessagePreview
        billId={bill.id}
        groupId={group?.id}
        description={split && !group
          ? 'รวมทุกกลุ่ม ใช้ดูภาพรวม — แต่ละกลุ่มจะได้เฉพาะยอดของตัวเอง เลือกกลุ่มด้านบนเพื่อดูข้อความจริง'
          : 'ข้อความเดียวกับที่จะส่งเข้ากลุ่ม ดูได้โดยไม่ใช้โควตา'}
      />

      <ItemsTable items={items} totalSales={totals.totalSales} profitPct={totals.profitPct} />

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>ลบบิลวันที่ {thaiLongDate(bill.billDate)}</DialogTitle>
            <DialogDescription>ยอดของวันนี้จะหายจากยอดรวมเดือน ถ้าแค่ต้องการแก้ไฟล์ ใช้ "อัปไฟล์ใหม่แทน" ได้เลย</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>ยกเลิก</DialogClose>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteBill.isPending}>
              {deleteBill.isPending ? 'กำลังลบ...' : 'ลบ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface TotalsProps { items: BillItemResponse[]; totalSales: number; profitPct: number }

const sum = (items: BillItemResponse[], key: 'billCount' | 'creditNoteCount' | 'creditNoteAmount') =>
  items.reduce((s, i) => s + (i[key] || 0), 0)

function Totals({ items, totalSales, profitPct }: TotalsProps) {
  const credit = sum(items, 'creditNoteAmount')
  const cards = [
    // ยอดขายจาก Express หักลดหนี้มาแล้ว — ห้ามหักซ้ำ
    { label: credit > 0 ? 'ยอดก่อนลดหนี้ (฿)' : 'ยอดขาย (฿)', value: fmt(totalSales + credit) },
    { label: 'พนักงาน', value: items.length },
    ...(credit > 0 ? [{ label: 'ยอดสุทธิ (฿)', value: fmt(totalSales) }] : []),
    { label: '%', value: `${profitPct.toFixed(1)}%` },
  ]
  return (
    <div className={cn('grid gap-3', credit > 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3')}>
      {cards.map((c) => (
        <div key={c.label} className="rounded-lg border p-3 text-center">
          <div className="text-lg font-bold num">{c.value}</div>
          <div className="text-xs text-muted-foreground">{c.label}</div>
        </div>
      ))}
    </div>
  )
}

function CreditCell({ count, amount }: { count: number; amount: number }) {
  if (!count) return <>-</>
  return <div><span>{count}</span><div className="text-xs text-muted-foreground">{fmt(amount)}</div></div>
}

function ItemsTable({ items, totalSales, profitPct }: TotalsProps) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>พนักงาน</TableHead>
            <TableHead className="text-right">ยอดก่อนลดหนี้</TableHead>
            <TableHead className="text-right">บิล</TableHead>
            <TableHead className="text-right">ลดหนี้</TableHead>
            <TableHead className="text-right">ยอดสุทธิ</TableHead>
            <TableHead className="text-right">%</TableHead>
            <TableHead className="w-10">Match</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell>
                <div className="font-medium">{item.repNickname}</div>
                <div className="text-xs text-muted-foreground">/{item.rawCode}{item.noSend && ' · ไม่ส่งเข้ากลุ่ม'}</div>
              </TableCell>
              <TableCell className="text-right num font-medium">{fmt(item.salesAmount + (item.creditNoteAmount || 0))}</TableCell>
              <TableCell className="text-right num">{item.billCount || '-'}</TableCell>
              <TableCell className="text-right num"><CreditCell count={item.creditNoteCount} amount={item.creditNoteAmount} /></TableCell>
              <TableCell className="text-right num font-medium">{fmt(item.salesAmount)}</TableCell>
              <TableCell className="text-right num">{item.profitPct.toFixed(1)}%</TableCell>
              <TableCell>
                {item.matchedRepId
                  ? <Check className="mx-auto size-4 text-green-600" aria-label="ตรงกับเซลล์ในระบบ" />
                  : <CircleAlert className="mx-auto size-4 text-amber-500" aria-label="ไม่ตรงกับเซลล์ในระบบ" />}
              </TableCell>
            </TableRow>
          ))}
          <TableRow className="bg-muted/50 font-bold">
            <TableCell>รวม ({items.length} คน)</TableCell>
            <TableCell className="text-right num">{fmt(totalSales + sum(items, 'creditNoteAmount'))}</TableCell>
            <TableCell className="text-right num">{sum(items, 'billCount') || '-'}</TableCell>
            <TableCell className="text-right num"><CreditCell count={sum(items, 'creditNoteCount')} amount={sum(items, 'creditNoteAmount')} /></TableCell>
            <TableCell className="text-right num">{fmt(totalSales)}</TableCell>
            <TableCell className="text-right num">{profitPct.toFixed(1)}%</TableCell>
            <TableCell />
          </TableRow>
        </TableBody>
      </Table>
    </div>
  )
}
