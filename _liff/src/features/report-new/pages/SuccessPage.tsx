import { useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Check, Copy, AlertTriangle, Send, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { BottomBar } from '@/components/shared'
import { closeLiff } from '@/lib/liff-helpers'
import { sendChatMessages } from '@/lib/liff-helpers'

/** L8 — ส่งสำเร็จ */
export function SuccessPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const code = params.get('code') || ''
  const name = params.get('name') || ''
  const [sent, setSent] = useState(params.get('sent') !== 'false')
  const [retrying, setRetrying] = useState(false)

  async function handleRetry() {
    const raw = sessionStorage.getItem('pendingChatMessages')
    if (!raw) { toast.error('ไม่พบข้อความที่จะส่ง'); return }
    setRetrying(true)
    try {
      const messages = JSON.parse(raw) as unknown[]
      const ok = await sendChatMessages(messages)
      if (ok) { setSent(true); sessionStorage.removeItem('pendingChatMessages'); toast.success('ส่งเข้ากลุ่มแล้ว') }
      else { toast.error('ส่งไม่ได้ — ต้องเปิดจากกลุ่ม LINE') }
    } catch { toast.error('ส่งไม่สำเร็จ กรุณาลองใหม่') }
    finally { setRetrying(false) }
  }

  async function handleCopy() {
    const text = `งานใหม่ #${code} ${name}`
    try { await navigator.clipboard.writeText(text); toast.success('คัดลอกแล้ว') }
    catch { toast.error('คัดลอกไม่ได้ กรุณาคัดลอกเอง') }
  }

  const hasPending = !sent && !!sessionStorage.getItem('pendingChatMessages')

  return (
    <div className="min-h-dvh bg-card flex flex-col items-center justify-center px-6 pb-28">
      <div className="w-full max-w-sm text-center space-y-4">
        {sent ? (
          <>
            <div className="size-20 mx-auto rounded-full bg-primary flex items-center justify-center">
              <Check className="size-10 text-white" strokeWidth={3} />
            </div>
            <h1 className="text-xl font-bold">บันทึกเรียบร้อย</h1>
            <p className="text-sm text-muted-foreground">ส่งรายงานเข้ากลุ่มแล้ว</p>
          </>
        ) : (
          <>
            <div className="size-20 mx-auto rounded-full bg-muted flex items-center justify-center">
              <AlertTriangle className="size-10 text-muted-foreground" />
            </div>
            <h1 className="text-xl font-bold">บันทึกแล้ว</h1>
            <div className="rounded-[10px] border border-border p-3 text-left space-y-1">
              <div className="flex items-start gap-2">
                <AlertTriangle className="size-4 text-destructive mt-0.5 shrink-0" />
                <p className="text-sm text-muted-foreground">
                  ส่งการ์ดเข้ากลุ่มไม่ได้ เพราะไม่ได้เปิดจากกลุ่ม — ข้อมูลบันทึกในระบบแล้ว
                </p>
              </div>
            </div>
          </>
        )}

        {/* Summary card */}
        <div className="bg-muted rounded-[10px] px-4 py-3 text-left space-y-1">
          <p className="text-sm font-bold num">#{code}</p>
          <p className="text-sm text-muted-foreground">{name}</p>
        </div>

        {/* Not-sent actions */}
        {hasPending && (
          <div className="space-y-2 pt-2">
            <Button onClick={handleRetry} disabled={retrying} size="lg" className="w-full gap-2">
              <Send className="size-4" />
              {retrying ? 'กำลังส่ง...' : 'ส่งเข้ากลุ่มอีกครั้ง'}
            </Button>
            <Button onClick={handleCopy} variant="outline" size="default" className="w-full gap-2">
              <Copy className="size-4" />
              คัดลอกข้อความ
            </Button>
          </div>
        )}
      </div>

      {/* Bottom Bar */}
      <BottomBar>
        {sent ? (
          <>
            <Button variant="outline" size="lg" onClick={() => navigate(`/sites/${code}`)} className="flex-1">
              ดูงานนี้
            </Button>
            <Button size="lg" onClick={() => navigate('/new')} className="flex-[2]">
              <Plus className="size-4 mr-1" />
              รายงานงานถัดไป
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" size="lg" onClick={() => navigate('/')} className="flex-1">
              ดูงานของฉัน
            </Button>
            <Button size="lg" onClick={() => navigate('/new')} className="flex-[2]">
              <Plus className="size-4 mr-1" />
              รายงานงานถัดไป
            </Button>
          </>
        )}
      </BottomBar>
    </div>
  )
}
