import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useBillPreview } from '../hooks'

/** ข้อความที่จะส่งเข้า LINE — ใช้ตรวจก่อนส่ง หรือคัดลอกไปวางเองเมื่อโควตาเต็ม */
export function MessagePreview({ billId, groupId, description }: { billId: string; groupId?: string; description: string }) {
  const { data: text, isLoading } = useBillPreview(billId, groupId)

  async function copy() {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      toast.success('คัดลอกข้อความแล้ว')
    } catch {
      toast.error('คัดลอกไม่สำเร็จ')
    }
  }

  return (
    <section className="border rounded-lg">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b">
        <div>
          <h3 className="text-sm font-medium">ตัวอย่างข้อความ LINE</h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <Button variant="outline" size="sm" onClick={copy} disabled={!text}>
          <Copy className="size-3.5 mr-1" /> คัดลอกข้อความ
        </Button>
      </div>
      {isLoading ? (
        <Skeleton className="m-4 h-40" />
      ) : text ? (
        <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words px-4 py-3 font-sans text-sm leading-relaxed">{text}</pre>
      ) : (
        <p className="p-4 text-sm text-muted-foreground">โหลดตัวอย่างข้อความไม่สำเร็จ</p>
      )}
    </section>
  )
}
