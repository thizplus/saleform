import * as React from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, Code2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { samplePhotos } from '@/components/shared'
import { ME, useStore } from '@/lib/store'
import { buildFlex, type FlexInput } from '@/lib/flex'
import { phone as fmtPhone, relDay, shortDay, time } from '@/lib/fmt'

/** หลังส่ง: แสดงข้อความที่ถูกส่งเข้ากลุ่ม LINE (Flex การ์ดเดียว รวมรูปเป็นตาราง) */
export function SuccessPage() {
  const navigate = useNavigate()
  const { state } = useLocation() as { state?: { code: string; kind: 'new' | 'follow_up' } }
  const { getSite, reportsOf } = useStore()
  const [showJson, setShowJson] = React.useState(false)
  const site = state ? getSite(state.code) : undefined
  if (!site || !state) return <div className="p-6 text-center"><Link to="/" className="underline">กลับหน้าแรก</Link></div>

  const last = reportsOf(site.id)[0]
  const photos = last.photoUrls ?? samplePhotos(last.id, last.photos)
  const flex: FlexInput = {
    kind: state.kind, status: site.status, siteCode: site.siteCode, title: site.customerName, repName: ME.nickname,
    rows: ([
      ['พื้นที่', `ต.${site.tambon} อ.${site.amphoe}`],
      site.phone ? ['โทร', fmtPhone(site.phone)] : null,
      site.status === 'following' && site.nextFollowUp ? ['นัดถัดไป', `${shortDay(site.nextFollowUp)} (${relDay(site.nextFollowUp)})`] : null,
      site.status === 'lost' && site.lostReason ? ['สาเหตุ', `${site.lostReason}${site.competitor ? ` · ${site.competitor}` : ''}`] : null,
      ['ขั้นตอน', site.stage],
    ].filter(Boolean) as [string, string][]),
    note: last.note, photos, liffUrl: `https://liff.line.me/<LIFF_ID>/sites/${site.siteCode}`,
  }

  return (
    <div className="min-h-full px-4 pt-10 pb-8">
      <div className="text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-success text-white"><Check className="size-7" strokeWidth={3} /></span>
        <h1 className="mt-3 text-xl font-bold">{state.kind === 'new' ? 'ส่งรายงานงานใหม่แล้ว' : 'อัปเดตงานแล้ว'}</h1>
        <p className="mt-1 text-sm text-muted-foreground">รหัสงาน <b className="num text-foreground">#{site.siteCode}</b> · ส่งเข้ากลุ่ม LINE ในนามคุณแล้ว</p>
      </div>

      <div className="mt-6 rounded-3xl bg-[#8CABD9] p-3 dark:bg-[#2b3a52]">
        <div className="mb-2 text-center text-[11px] text-white/80">กลุ่มเซลล์ UP Steel</div>
        <div className="flex items-end justify-end gap-1.5">
          <span className="num pb-1 text-[10px] text-white/80">อ่านแล้ว<br />{time(new Date())}</span>
          <FlexPreview data={flex} />
        </div>
      </div>

      <button type="button" onClick={() => setShowJson((s) => !s)} className="mx-auto mt-3 flex items-center gap-1.5 text-xs text-muted-foreground underline underline-offset-4">
        <Code2 className="size-3.5" /> {showJson ? 'ซ่อน' : 'ดู'} Flex JSON (สำหรับทีม dev)
      </button>
      {showJson && (
        <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-muted p-3 text-[11px] leading-snug">{JSON.stringify(buildFlex(flex), null, 2)}</pre>
      )}

      <div className="mt-6 grid gap-2">
        <Button size="xl" onClick={() => navigate(state.kind === 'new' ? '/new' : '/', { replace: true })}>
          {state.kind === 'new' ? 'รายงานงานถัดไป' : 'กลับไปงานของฉัน'}
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" className="h-11" onClick={() => navigate(`/sites/${site.siteCode}`, { replace: true })}>ดูงานนี้</Button>
          <Button variant="outline" size="lg" className="h-11" onClick={() => navigate('/', { replace: true })}>หน้าแรก</Button>
        </div>
      </div>
    </div>
  )
}

const HEAD: Record<string, [string, string]> = {
  following: ['ติดตาม', 'bg-neutral-950'], won: ['จบได้ ✓', 'bg-[#16A34A]'], lost: ['จบที่อื่น', 'bg-[#DC2626]'], cancelled: ['ยกเลิก', 'bg-neutral-500'],
}

/** หน้าตาโดยประมาณของ Flex bubble ในแชท LINE (สีตายตัวแบบ LINE ไม่ตามธีม) */
export function FlexPreview({ data }: { data: FlexInput }) {
  const [label, bg] = data.kind === 'new' ? ['งานใหม่', 'bg-neutral-950'] : HEAD[data.status]
  const shown = data.photos.slice(0, 4)
  const more = data.photos.length - shown.length
  return (
    <div className="w-[78%] max-w-[300px] overflow-hidden rounded-2xl bg-white text-neutral-900 shadow-sm">
      <div className={`flex items-center justify-between px-3 py-2.5 text-sm text-white ${bg}`}>
        <b>{label}</b><span className="num text-white/70">#{data.siteCode}</span>
      </div>
      <div className="space-y-1.5 p-3">
        <div className="font-bold">{data.title}</div>
        {data.rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[4.5rem_1fr] gap-2 text-xs"><span className="text-neutral-500">{k}</span><span>{v}</span></div>
        ))}
        {data.note && <p className="pt-1 text-xs leading-relaxed text-neutral-700">{data.note}</p>}
        {shown.length > 0 && (
          <div className={`grid gap-1 pt-2 ${shown.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {shown.map((p, i) => (
              <div key={i} className={`relative overflow-hidden rounded-md ${shown.length === 1 ? 'aspect-[4/3]' : 'aspect-square'} ${shown.length === 3 && i === 2 ? 'col-span-2 aspect-[2/1]' : ''}`}>
                <img src={p} alt="" className="size-full object-cover" />
                {i === shown.length - 1 && more > 0 && <span className="absolute inset-0 grid place-items-center bg-black/50 text-lg font-bold text-white">+{more}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="border-t py-2.5 text-center text-sm font-bold text-[#2a6cd6]">ดูรายละเอียด</div>
    </div>
  )
}
