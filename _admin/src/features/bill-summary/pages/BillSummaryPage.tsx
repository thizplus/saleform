import { useState, useRef, useMemo, useEffect } from 'react'
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query'
import { Upload, Trash2, Send, FileText, Check, CircleAlert, Settings } from 'lucide-react'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Calendar } from '@/components/ui/calendar'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { PageHeader, Empty } from '@/components/shared'
import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'
import { useBillsByMonth, useBillDetail, billKeys } from '../hooks'
import { MessagePreview } from '../components/MessagePreview'
import { MonthByRepTable } from '../components/MonthByRepTable'
import { billService, type BillUploadResponse } from '../service'

/** ข้อความ error จาก API (axios ให้มาแค่ "Request failed with status code ...") */
function errorMessage(err: unknown, fallback: string) {
  if (isAxiosError<{ error?: { message?: string } }>(err)) return err.response?.data?.error?.message || fallback
  return err instanceof Error ? err.message : fallback
}

function fmt(n: number) {
  return n.toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

export function BillSummaryPage() {
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const today = new Date()

  const [month, setMonth] = useState(today)
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(today)
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null)

  const year = month.getFullYear()
  const monthNum = month.getMonth() + 1

  const { data: bills } = useBillsByMonth(year, monthNum)
  const { data: detail } = useBillDetail(selectedBillId)

  // สร้าง map วันที่ → bill สำหรับปฏิทิน
  const billMap = useMemo(() => {
    const m = new Map<string, typeof bills extends (infer T)[] | undefined ? T : never>()
    for (const b of bills ?? []) m.set(b.billDate, b)
    return m
  }, [bills])

  // เมื่อเลือกวันในปฏิทิน
  function handleDateSelect(date: Date | undefined) {
    setSelectedDate(date)
    if (date) {
      const key = toDateKey(date)
      const bill = billMap.get(key)
      setSelectedBillId(bill?.id ?? null)
    } else {
      setSelectedBillId(null)
    }
  }

  // Upload TXT
  const uploadMutation = useMutation({
    mutationFn: (file: File) => billService.upload(file),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: billKeys.all })
      setSelectedBillId(result.id)
      toast.success(`อัปโหลดสำเร็จ — ${result.itemCount} พนักงาน, ยอดรวม ${fmt(result.totalSales)} ฿`)
    },
    onError: (err) => {
      toast.error(errorMessage(err, 'อัปโหลดไม่สำเร็จ'))
    },
  })

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    uploadMutation.mutate(file)
    e.target.value = ''
  }

  // Send to LINE
  const sendMutation = useMutation({
    mutationFn: (id: string) => billService.sendToLINE(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billKeys.all })
      toast.success('ส่งสรุปเข้ากลุ่ม LINE แล้ว!')
    },
    onError: (err) => {
      toast.error(errorMessage(err, 'ส่งไม่สำเร็จ'))
    },
  })

  // Delete
  const deleteMutation = useMutation({
    mutationFn: (id: string) => billService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billKeys.all })
      setSelectedBillId(null)
      toast.success('ลบแล้ว')
    },
    onError: () => toast.error('ลบไม่สำเร็จ'),
  })

  // เลือกวันที่มีบิล → รวมถึงวันนั้น (ตรงกับ "รวมเดือน" ในข้อความ) ไม่งั้นรวมทั้งเดือนที่เปิดอยู่
  const monthTo = (selectedBillId && detail?.billDate) || toDateKey(new Date(year, monthNum, 0))

  // วันที่มีข้อมูลใน calendar — ใส่ modifier
  const uploadedDates = (bills ?? []).map((b) => new Date(b.billDate + 'T00:00:00'))
  const sentDates = (bills ?? []).filter((b) => b.sentAt).map((b) => new Date(b.billDate + 'T00:00:00'))

  return (
    <>
      <PageHeader title="สรุปยอดบิล" description="อัปโหลดไฟล์ TXT จาก Express → ดูยอดรายพนักงาน → ส่งสรุปเข้ากลุ่ม LINE" />

      <BillSettings />

      <div className="flex flex-col lg:flex-row gap-6">
        {/* ซ้าย: ปฏิทิน + Upload */}
        <div className="shrink-0 space-y-4">
          <div className="border rounded-lg p-3">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={handleDateSelect}
              month={month}
              onMonthChange={setMonth}
              modifiers={{
                uploaded: uploadedDates,
                sent: sentDates,
              }}
              modifiersClassNames={{
                uploaded: '[&_button]:ring-2 [&_button]:ring-primary/50 [&_button]:text-primary [&_button]:font-bold',
                sent: '[&_button]:ring-2 [&_button]:ring-green-500 [&_button]:text-green-700 [&_button]:font-bold dark:[&_button]:text-green-400',
              }}
            />
            <div className="flex gap-3 text-xs text-muted-foreground mt-2 px-1">
              <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-primary/30" /> อัปโหลดแล้ว</span>
              <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-green-500/30" /> ส่ง LINE แล้ว</span>
            </div>
          </div>
          <input ref={fileRef} type="file" accept=".txt,.TXT" className="hidden" onChange={handleFileChange} />
        </div>

        {/* ขวา: รายละเอียด */}
        <div className="flex-1 min-w-0 space-y-6">
          {selectedBillId && detail ? (
            <BillDetail
              bill={detail}
              onDelete={() => {
                if (confirm('ลบข้อมูลบิลวันนี้?')) deleteMutation.mutate(detail.id)
              }}
              deleting={deleteMutation.isPending}
              onSend={() => sendMutation.mutate(detail.id)}
              sending={sendMutation.isPending}
            />
          ) : selectedDate ? (
            <div className="border rounded-lg p-8 text-center space-y-3">
              <Empty>
                <p>ยังไม่มีข้อมูลบิลวันที่ {selectedDate.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}</p>
                <Button variant="outline" className="mt-2" onClick={() => fileRef.current?.click()}>
                  <Upload className="size-4 mr-1.5" /> อัปโหลดไฟล์
                </Button>
              </Empty>
            </div>
          ) : (
            <div className="border rounded-lg p-8 text-center">
              <Empty>เลือกวันที่ในปฏิทิน</Empty>
            </div>
          )}

          <MonthByRepTable to={monthTo} />
        </div>
      </div>
    </>
  )
}

function BillDetail({ bill, onDelete, deleting, onSend, sending }: { bill: BillUploadResponse; onDelete: () => void; deleting: boolean; onSend: () => void; sending: boolean }) {
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-base font-bold">
            {new Date(bill.billDate + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}
          </h2>
          <p className="text-xs text-muted-foreground">ไฟล์: {bill.fileName}</p>
          {!bill.sentAt && (
            <Badge variant="outline" className="mt-1 text-xs text-amber-600">ยังไม่ได้ส่ง LINE</Badge>
          )}
          {bill.sentAt && (
            <Badge variant="secondary" className="mt-1 text-xs gap-1 text-green-600">
              <Check className="size-3" /> ส่ง LINE แล้ว
            </Badge>
          )}
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={onSend} disabled={sending}>
            <Send className="size-3.5 mr-1" /> {sending ? 'กำลังส่ง...' : 'ส่งเข้ากลุ่ม LINE'}
          </Button>
          <Button variant="outline" size="sm" onClick={onDelete} disabled={deleting}>
            <Trash2 className="size-3.5 mr-1" /> ลบ
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      {(() => {
        const totalCN = bill.items.reduce((s, i) => s + (i.creditNoteAmount || 0), 0)
        // ยอดขายจาก Express หักลดหนี้มาแล้ว — ห้ามหักซ้ำ
        const grossSales = bill.totalSales + totalCN
        return (
          <div className={`grid gap-3 ${totalCN > 0 ? 'grid-cols-4' : 'grid-cols-3'}`}>
            <div className="border rounded-lg p-3 text-center">
              <div className="text-lg font-bold num">{fmt(grossSales)}</div>
              <div className="text-xs text-muted-foreground">{totalCN > 0 ? 'ยอดก่อนลดหนี้ (฿)' : 'ยอดขาย (฿)'}</div>
            </div>
            <div className="border rounded-lg p-3 text-center">
              <div className="text-lg font-bold num">{bill.itemCount}</div>
              <div className="text-xs text-muted-foreground">พนักงาน</div>
            </div>
            {totalCN > 0 && (
              <div className="border rounded-lg p-3 text-center">
                <div className="text-lg font-bold num">{fmt(bill.totalSales)}</div>
                <div className="text-xs text-muted-foreground">ยอดสุทธิ (฿)</div>
              </div>
            )}
            <div className="border rounded-lg p-3 text-center">
              <div className="text-lg font-bold num">{bill.profitPct.toFixed(1)}%</div>
              <div className="text-xs text-muted-foreground">%</div>
            </div>
          </div>
        )
      })()}

      <MessagePreview billId={bill.id} />

      {/* Items table */}
      <div className="border rounded-lg overflow-x-auto">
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
            {bill.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <div className="font-medium">{item.repNickname}</div>
                  <div className="text-xs text-muted-foreground">/{item.rawCode}</div>
                </TableCell>
                <TableCell className="text-right num font-medium">{fmt(item.salesAmount + (item.creditNoteAmount || 0))}</TableCell>
                <TableCell className="text-right num">{item.billCount || '-'}</TableCell>
                <TableCell className="text-right num">
                  {item.creditNoteCount ? (
                    <div>
                      <span>{item.creditNoteCount}</span>
                      <div className="text-xs text-muted-foreground">{fmt(item.creditNoteAmount)}</div>
                    </div>
                  ) : '-'}
                </TableCell>
                <TableCell className="text-right num font-medium">{fmt(item.salesAmount)}</TableCell>
                <TableCell className="text-right num">{item.profitPct.toFixed(1)}%</TableCell>
                <TableCell className="text-center">
                  {item.matchedRepId ? (
                    <Check className="size-4 text-green-600 mx-auto" />
                  ) : (
                    <CircleAlert className="size-4 text-amber-500 mx-auto" />
                  )}
                </TableCell>
              </TableRow>
            ))}
            {/* Total row */}
            <TableRow className="font-bold bg-muted/50">
              <TableCell>รวม ({bill.itemCount} คน)</TableCell>
              <TableCell className="text-right num">{fmt(bill.totalSales + bill.items.reduce((s, i) => s + (i.creditNoteAmount || 0), 0))}</TableCell>
              <TableCell className="text-right num">{bill.items.reduce((s, i) => s + (i.billCount || 0), 0) || '-'}</TableCell>
              <TableCell className="text-right num">
                {(() => {
                  const cnt = bill.items.reduce((s, i) => s + (i.creditNoteCount || 0), 0)
                  const amt = bill.items.reduce((s, i) => s + (i.creditNoteAmount || 0), 0)
                  return cnt ? <div><span>{cnt}</span><div className="text-xs text-muted-foreground">{fmt(amt)}</div></div> : '-'
                })()}
              </TableCell>
              <TableCell className="text-right num">{fmt(bill.totalSales)}</TableCell>
              <TableCell className="text-right num">{bill.profitPct.toFixed(1)}%</TableCell>
              <TableCell />
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function toDateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ─── Settings Section ───

interface DailySummaryConfig {
  enabled: boolean
  time: string
  groupIds: string[]
}

interface LineGroup {
  id: string
  groupId: string
  groupName: string
  leftAt: string | null
}

function BillSettings() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)

  const { data: config } = useQuery({
    queryKey: ['daily-summary-config'],
    queryFn: async () => {
      const res = await apiClient.get<{ data: DailySummaryConfig }>(ADMIN_ROUTES.DAILY_SUMMARY)
      return res.data.data
    },
  })

  const { data: groups } = useQuery({
    queryKey: ['line-groups'],
    queryFn: async () => {
      const res = await apiClient.get<{ data: LineGroup[] }>(ADMIN_ROUTES.GROUPS)
      return res.data.data
    },
    enabled: open,
  })

  const [enabled, setEnabled] = useState(false)
  const [time, setTime] = useState('18:00')
  const [groupIds, setGroupIds] = useState<string[]>([])

  useEffect(() => {
    if (config) {
      setEnabled(config.enabled)
      setTime(config.time || '18:00')
      setGroupIds(config.groupIds?.length ? config.groupIds : [])
    }
  }, [config])

  const saveMutation = useMutation({
    mutationFn: async () => {
      await apiClient.put(ADMIN_ROUTES.DAILY_SUMMARY, { enabled, time, groupIds })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-summary-config'] })
      toast.success('บันทึกการตั้งค่าแล้ว')
    },
    onError: () => toast.error('บันทึกไม่สำเร็จ'),
  })

  function toggleGroup(gid: string) {
    setGroupIds((prev) =>
      prev.includes(gid) ? prev.filter((id) => id !== gid) : [...prev, gid]
    )
  }

  const selectedCount = groupIds.length
  const statusText = config
    ? config.enabled
      ? `เปิดอยู่ — ส่ง ${config.time} น. | ${selectedCount} กลุ่ม`
      : 'ปิดอยู่'
    : 'กำลังโหลด...'

  return (
    <div className="border rounded-lg">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Settings className="size-4 text-muted-foreground" />
          <span className="text-sm font-medium">ตั้งค่าส่ง LINE อัตโนมัติ</span>
        </div>
        <span className="text-xs text-muted-foreground">{statusText}</span>
      </button>

      {open && (
        <div className="border-t px-4 py-4 space-y-4 max-w-lg">
          {/* เปิด/ปิด */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">ส่งอัตโนมัติ</p>
              <p className="text-xs text-muted-foreground">ส่งสรุปบิลเข้ากลุ่มตามเวลา</p>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>

          {/* เวลา */}
          <div className="space-y-1">
            <Label className="text-sm">เวลาส่ง</Label>
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-32" />
          </div>

          {/* กลุ่ม LINE */}
          <div className="space-y-2">
            <Label className="text-sm">กลุ่ม LINE ({selectedCount} กลุ่ม)</Label>
            <p className="text-xs text-muted-foreground">ทุกกลุ่มที่ติ๊กจะเห็นยอดของเซลล์ทุกคน ยังไม่แยกตามกลุ่ม</p>
            {groups && groups.length > 0 ? (
              <div className="rounded-lg border divide-y max-h-48 overflow-y-auto">
                {groups.map((g) => (
                  <label
                    key={g.groupId}
                    className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/50"
                  >
                    <input
                      type="checkbox"
                      checked={groupIds.includes(g.groupId)}
                      onChange={() => toggleGroup(g.groupId)}
                      className="size-4 rounded border-input accent-primary"
                    />
                    <span className="text-sm truncate">{g.groupName || g.groupId}</span>
                    {g.leftAt && <span className="text-xs text-destructive shrink-0">บอทออกแล้ว</span>}
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                ยังไม่มีกลุ่ม — เชิญ Bot เข้ากลุ่ม LINE แล้วส่งข้อความ 1 ครั้ง
              </p>
            )}
          </div>

          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} size="sm">
            {saveMutation.isPending ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
          </Button>
        </div>
      )}
    </div>
  )
}
