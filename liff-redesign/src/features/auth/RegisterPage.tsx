import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock3 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, BottomBar, Chips, Field, useKeyboardOpen } from '@/components/shared'
import { AMPHOES } from '@/lib/data'
import { phone as fmtPhone } from '@/lib/fmt'

/** L1 — ลงทะเบียนครั้งแรก (ชื่อ LINE ดึงมาให้แล้ว กรอกแค่ 3 อย่าง) */
export function RegisterPage() {
  const navigate = useNavigate()
  const kb = useKeyboardOpen()
  const [nick, setNick] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [areas, setAreas] = React.useState<string[]>([])
  const ok = nick.trim() && phone.replace(/\D/g, '').length === 10 && areas.length > 0

  return (
    <div className="min-h-full px-4 pt-8 pb-28">
      <div className="flex items-center gap-3">
        <Avatar name="Fah" className="size-12 text-base" />
        <div>
          <div className="text-xs text-muted-foreground">เข้าสู่ระบบด้วย LINE</div>
          <div className="font-bold">Fah Wanida</div>
        </div>
      </div>
      <h1 className="mt-6 text-2xl font-bold">ลงทะเบียนเซลล์</h1>
      <p className="mt-1 text-sm text-muted-foreground">กรอกครั้งเดียว แอดมินอนุมัติแล้วใช้งานได้เลย</p>

      <div className="mt-6 space-y-5">
        <Field label="ชื่อเล่น" required>
          <input value={nick} onChange={(e) => setNick(e.target.value)} placeholder="ชื่อที่ทีมเรียก"
            className="h-12 w-full rounded-xl border px-3.5 text-base outline-none focus:border-foreground" />
        </Field>
        <Field label="เบอร์โทร" required>
          <input inputMode="tel" value={phone} onChange={(e) => setPhone(fmtPhone(e.target.value.replace(/\D/g, '').slice(0, 10)))} placeholder="0XX-XXX-XXXX"
            className="num h-12 w-full rounded-xl border px-3.5 text-lg outline-none focus:border-foreground" />
        </Field>
        <Field label="พื้นที่ที่ดูแล" hint="เลือกได้หลายอำเภอ" required>
          <Chips multiple options={AMPHOES} value={areas} onChange={(v) => setAreas(v as string[])} size="sm" />
        </Field>
      </div>

      <BottomBar hidden={kb}>
        <Button size="xl" className="w-full" disabled={!ok} onClick={() => navigate('/pending')}>ส่งลงทะเบียน</Button>
      </BottomBar>
    </div>
  )
}

export function PendingPage() {
  const navigate = useNavigate()
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-8 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-warning-soft text-warning-ink"><Clock3 className="size-8" /></span>
      <h1 className="mt-4 text-xl font-bold">รอแอดมินอนุมัติ</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">ส่งข้อมูลให้แอดมินแล้ว เมื่ออนุมัติ ปิดแล้วเปิดหน้านี้ใหม่ได้เลย<br />ถ้ารอนาน ทักหัวหน้าทีมในกลุ่ม LINE</p>
      <Button variant="outline" className="mt-6 h-11 px-5" onClick={() => navigate('/')}>(ต้นแบบ) ไปหน้าแรก</Button>
    </div>
  )
}
