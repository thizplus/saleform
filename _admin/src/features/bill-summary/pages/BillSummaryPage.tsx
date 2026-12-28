import * as React from 'react'
import { Upload } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader, Empty } from '@/components/shared'
import { useExpressSources } from '@/features/express'
import { apiErrorMessage } from '@/lib/api-error'
import { AutoSendStatus } from '../components/AutoSendStatus'
import { BillDetail } from '../components/BillDetail'
import { MonthByRepTable } from '../components/MonthByRepTable'
import { UploadConfirmDialog } from '../components/UploadConfirmDialog'
import { fromDateKey, thaiLongDate, toDateKey } from '../format'
import { useBillDetail, useBillsByMonth, usePlanUpload } from '../hooks'
import type { BillUploadPlan, BillUploadResponse } from '../service'

export function BillSummaryPage() {
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [month, setMonth] = React.useState(() => new Date())
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(() => new Date())
  const [expressId, setExpressId] = React.useState<string | null>(null)
  const [groupId, setGroupId] = React.useState<string>()
  const [pending, setPending] = React.useState<{ file: File; plan: BillUploadPlan } | null>(null)

  const year = month.getFullYear()
  const monthNum = month.getMonth() + 1
  const { data: sources, isLoading: loadingSources } = useExpressSources()
  const { data: allBills, isLoading: loadingBills } = useBillsByMonth(year, monthNum)

  // Express ที่ปิดใช้งานแล้วยังดูยอดเก่าได้
  const choices = (sources ?? []).filter((s) => s.isActive || s.billCount > 0)
  const express = choices.find((s) => s.id === expressId) ?? choices.find((s) => s.isActive) ?? choices[0]

  const dateKey = selectedDate && toDateKey(selectedDate)
  const billOn = (id: string) => allBills?.find((b) => b.expressSourceId === id && b.billDate === dateKey)
  const bills = (allBills ?? []).filter((b) => b.expressSourceId === express?.id)
  const selected = express && billOn(express.id)
  const { data: detail } = useBillDetail(selected?.id)
  // กลุ่มที่เลือกไว้อาจไม่มียอดในไฟล์ของวันอื่น
  const activeGroupId = detail?.groups.some((g) => g.id === groupId) ? groupId : undefined

  const planUpload = usePlanUpload()

  function pickFile() {
    fileRef.current?.click()
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !express) return
    planUpload.mutate({ file, expressSourceId: express.id }, {
      onSuccess: (plan) => setPending({ file, plan }),
      onError: (err) => toast.error(apiErrorMessage(err, 'อ่านไฟล์ไม่สำเร็จ')),
    })
  }

  function handleUploaded(bill: BillUploadResponse) {
    const date = fromDateKey(bill.billDate)
    setPending(null)
    setMonth(date)
    setSelectedDate(date)
  }

  // เลือกวันที่มีบิล → รวมถึงวันนั้น (ตรงกับ "รวมเดือน" ในข้อความ) ไม่งั้นรวมทั้งเดือนที่เปิดอยู่
  const monthTo = selected?.billDate ?? toDateKey(new Date(year, monthNum, 0))

  return (
    <>
      <PageHeader title="สรุปยอดบิล" description="อัปโหลดไฟล์ TXT จาก Express → ดูยอดรายพนักงาน → ส่งสรุปเข้ากลุ่ม LINE" />
      <input ref={fileRef} type="file" accept=".txt,.TXT" className="hidden" onChange={handleFileChange} />

      {choices.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b">
          {choices.map((s) => {
            const uploaded = !!billOn(s.id)
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => { setExpressId(s.id); setGroupId(undefined) }}
                className={cn('-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm',
                  s.id === express?.id ? 'border-foreground font-bold' : 'border-transparent text-muted-foreground hover:text-foreground')}
              >
                {s.name}
                {dateKey && (
                  <span className={cn('rounded px-1.5 text-xs font-normal', uploaded ? 'bg-green-500/10 text-green-700 dark:text-green-400' : 'bg-muted text-muted-foreground')}>
                    {uploaded ? 'อัปแล้ว' : 'ยังไม่อัป'}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      {loadingSources ? (
        <Skeleton className="h-64 rounded-lg" />
      ) : !express ? (
        <Empty>ยังไม่มี Express ที่เปิดใช้งาน — เพิ่มได้ที่เมนู Express</Empty>
      ) : (
        <>
          <AutoSendStatus expressId={express.id} />

          <div className="flex flex-col gap-6 lg:flex-row">
            <div className="shrink-0">
              <div className="rounded-lg border p-3">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  month={month}
                  onMonthChange={setMonth}
                  modifiers={{
                    uploaded: bills.map((b) => fromDateKey(b.billDate)),
                    sent: bills.filter((b) => b.sentAt).map((b) => fromDateKey(b.billDate)),
                  }}
                  modifiersClassNames={{
                    uploaded: '[&_button]:ring-2 [&_button]:ring-primary/50 [&_button]:text-primary [&_button]:font-bold',
                    sent: '[&_button]:ring-2 [&_button]:ring-green-500 [&_button]:text-green-700 [&_button]:font-bold dark:[&_button]:text-green-400',
                  }}
                />
                <div className="mt-2 flex gap-3 px-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-primary/30" /> อัปโหลดแล้ว</span>
                  <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-green-500/30" /> ส่ง LINE แล้ว</span>
                </div>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-6">
              {selected && detail ? (
                <BillDetail
                  key={detail.id}
                  bill={detail}
                  groupId={activeGroupId}
                  onGroupChange={setGroupId}
                  onReplace={pickFile}
                  replacing={planUpload.isPending}
                />
              ) : selected || loadingBills ? (
                <Skeleton className="h-64 rounded-lg" />
              ) : dateKey ? (
                <div className="rounded-lg border p-8 text-center">
                  <Empty>
                    <p>ยังไม่มีข้อมูลบิลวันที่ {thaiLongDate(dateKey)}{choices.length > 1 && ` ของ ${express.name}`}</p>
                    {express.isActive && (
                      <Button variant="outline" className="mt-2" onClick={pickFile} disabled={planUpload.isPending}>
                        <Upload className="size-4" />{planUpload.isPending ? 'กำลังอ่านไฟล์...' : 'อัปโหลดไฟล์'}
                      </Button>
                    )}
                  </Empty>
                </div>
              ) : (
                <div className="rounded-lg border p-8 text-center"><Empty>เลือกวันที่ในปฏิทิน</Empty></div>
              )}

              <MonthByRepTable to={monthTo} express={express} groupId={activeGroupId} />
            </div>
          </div>
        </>
      )}

      {pending && (
        <UploadConfirmDialog
          file={pending.file}
          plan={pending.plan}
          selectedDate={dateKey}
          onClose={() => setPending(null)}
          onUploaded={handleUploaded}
        />
      )}
    </>
  )
}
