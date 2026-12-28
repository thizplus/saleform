import { Check, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { apiErrorMessage } from '@/lib/api-error'
import { fmt } from '../format'
import { useSendBill } from '../hooks'
import type { BillGroupTotal, BillUploadResponse } from '../service'

function SendStatus({ group }: { group: BillGroupTotal }) {
  if (group.sentAt) {
    const at = new Date(group.sentAt).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    return <Badge variant="secondary" className="gap-1 text-green-600"><Check className="size-3" />ส่งแล้ว {at}</Badge>
  }
  if (group.botLeft) return <Badge variant="destructive">บอทออกจากกลุ่มแล้ว</Badge>
  if (!group.notifyEnabled) return <Badge variant="outline">ปิดแจ้งเตือนอยู่</Badge>
  return <Badge variant="outline" className="text-amber-600">ยังไม่ได้ส่ง</Badge>
}

/** ส่งสรุปเข้ากลุ่ม LINE แยกกลุ่ม แต่ละกลุ่มได้เฉพาะยอดของตัวเอง */
export function GroupSendList({ bill }: { bill: BillUploadResponse }) {
  const send = useSendBill()
  const enabled = bill.groups.filter((g) => g.notifyEnabled && !g.botLeft)

  function handleSend(groupId?: string) {
    send.mutate({ id: bill.id, groupId }, {
      onSuccess: ({ sent, failed }) => {
        if (failed.length) toast.warning(`ส่งแล้ว: ${sent.join(', ')} · ส่งไม่สำเร็จ: ${failed.join(', ')}`)
        else toast.success(`ส่งสรุปแล้ว: ${sent.join(', ')}`)
      },
      onError: (err) => toast.error(apiErrorMessage(err, 'ส่งไม่สำเร็จ')),
    })
  }

  return (
    <section className="rounded-lg border">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <h3 className="text-sm font-medium">ส่งสรุปเข้ากลุ่ม LINE</h3>
        {enabled.length > 1 && (
          <Button size="sm" onClick={() => handleSend()} disabled={send.isPending}>
            <Send className="size-3.5" />ส่งทุกกลุ่มที่เปิดแจ้งเตือน
          </Button>
        )}
      </div>
      {bill.groups.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">ไฟล์นี้ยังไม่มียอดที่อยู่ในกลุ่มไหน</p>
      ) : (
        <div className="divide-y">
          {bill.groups.map((g) => (
            <div key={g.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate text-sm font-medium">{g.name}</p>
                <p className="text-xs text-muted-foreground num">{g.itemCount} พนักงาน · {fmt(g.totalSales)} ฿</p>
              </div>
              <SendStatus group={g} />
              <Button
                variant={g.notifyEnabled && !g.sentAt && enabled.length === 1 ? 'default' : 'outline'}
                size="sm"
                disabled={send.isPending || g.botLeft}
                onClick={() => handleSend(g.id)}
              >
                <Send className="size-3.5" />
                {send.isPending && send.variables?.groupId === g.id ? 'กำลังส่ง...' : g.sentAt ? 'ส่งอีกครั้ง' : 'ส่ง'}
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
