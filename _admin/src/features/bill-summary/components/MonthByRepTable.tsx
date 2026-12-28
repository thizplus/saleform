import { Fragment, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { useMonthByRep } from '../hooks'
import type { ExpressSource } from '@/features/express'
import type { BillRepMonth } from '../service'

const baht = (n: number) => n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const credit = (n: number) => (n ? `-${baht(n)}` : '-')

const thaiDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date + 'T00:00:00').toLocaleDateString('th-TH', options)

/** เซลล์ก่อน (ยอดมากไปน้อย) แล้วหน้าร้านและกรณีพิเศษ — กลุ่มเดียวกับข้อความ LINE */
function groupOf(rep: BillRepMonth, { storePrefix, specialPrefix }: ExpressSource) {
  if (storePrefix && rep.rawCode.startsWith(storePrefix)) return { order: 1, label: 'หน้าร้าน' }
  if (specialPrefix && rep.rawCode.startsWith(specialPrefix)) return { order: 2, label: 'กรณีพิเศษ' }
  return { order: 0, label: '' }
}

/** ยอดรวมเดือนรายเซลล์ กดแถวเพื่อดูว่ามาจากวันไหนบ้าง */
export function MonthByRepTable({ to, express, groupId }: { to: string; express: ExpressSource; groupId?: string }) {
  const { data, isLoading, isError } = useMonthByRep(to, { expressSourceId: express.id, groupId })
  const [openCode, setOpenCode] = useState<string | null>(null)

  const reps = [...(data ?? [])].sort(
    (a, b) => groupOf(a, express).order - groupOf(b, express).order || b.totalSales - a.totalSales,
  )

  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-base font-bold">ยอดรวมเดือนรายเซลล์</h3>
        <p className="text-xs text-muted-foreground">
          1–{thaiDate(to, { day: 'numeric', month: 'short', year: '2-digit' })} · กดที่ชื่อเพื่อดูยอดรายวัน
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : isError ? (
        <p className="border rounded-lg p-4 text-sm text-muted-foreground">โหลดยอดรวมเดือนไม่สำเร็จ</p>
      ) : reps.length === 0 ? (
        <p className="border rounded-lg p-4 text-sm text-muted-foreground">ยังไม่มีบิลในเดือนนี้</p>
      ) : (
        <div className="border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>พนักงาน</TableHead>
                <TableHead className="text-right">บิล</TableHead>
                <TableHead className="text-right">ยอดรวม (฿)</TableHead>
                <TableHead className="text-right">ลดหนี้ (฿)</TableHead>
                <TableHead className="text-right">ยอดสุทธิ (฿)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reps.map((rep) => {
                const open = openCode === rep.rawCode
                const group = groupOf(rep, express).label
                return (
                  <Fragment key={rep.rawCode}>
                    <TableRow>
                      <TableCell>
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={() => setOpenCode(open ? null : rep.rawCode)}
                          className="flex w-full items-center gap-2 text-left"
                        >
                          {open ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
                          <span>
                            <span className="block font-medium">{rep.rawName}</span>
                            <span className="block text-xs text-muted-foreground">/{rep.rawCode}{group && ` · ${group}`}</span>
                          </span>
                        </button>
                      </TableCell>
                      <TableCell className="text-right num">{rep.billCount}</TableCell>
                      <TableCell className="text-right num">{baht(rep.grossSales)}</TableCell>
                      <TableCell className="text-right num">{credit(rep.creditNoteAmount)}</TableCell>
                      <TableCell className="text-right num font-medium">{baht(rep.totalSales)}</TableCell>
                    </TableRow>
                    {open && rep.days.map((d) => (
                      <TableRow key={d.date} className="bg-muted/30">
                        <TableCell className="pl-10 text-muted-foreground">{thaiDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</TableCell>
                        <TableCell className="text-right num">{d.billCount}</TableCell>
                        <TableCell className="text-right num">{baht(d.grossSales)}</TableCell>
                        <TableCell className="text-right num">{credit(d.creditNoteAmount)}</TableCell>
                        <TableCell className="text-right num">{baht(d.salesAmount)}</TableCell>
                      </TableRow>
                    ))}
                  </Fragment>
                )
              })}
              <TableRow className="font-bold bg-muted/50">
                <TableCell>รวมทั้งหมด</TableCell>
                <TableCell className="text-right num">{reps.reduce((s, r) => s + r.billCount, 0)}</TableCell>
                <TableCell className="text-right num">{baht(reps.reduce((s, r) => s + r.grossSales, 0))}</TableCell>
                <TableCell className="text-right num">{credit(reps.reduce((s, r) => s + r.creditNoteAmount, 0))}</TableCell>
                <TableCell className="text-right num">{baht(reps.reduce((s, r) => s + r.totalSales, 0))}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  )
}
