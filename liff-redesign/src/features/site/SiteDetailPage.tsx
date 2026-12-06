import * as React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Lightbox from 'yet-another-react-lightbox'
import 'yet-another-react-lightbox/styles.css'
import { Copy, MapPin, Navigation, Phone } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { BottomBar, StatusBadge, TopBar, samplePhotos } from '@/components/shared'
import { ME, useStore } from '@/lib/store'
import { overdueDays, repById } from '@/lib/data'
import { phone as fmtPhone, relDay, shortDay, thDate, time } from '@/lib/fmt'

/** L7 — รายละเอียดหน้างาน: ข้อมูลหลักอยู่ในจอแรก เบอร์เป็นข้อความกดโทรได้ */
export function SiteDetailPage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { getSite, reportsOf } = useStore()
  const site = getSite(code)
  const [lightbox, setLightbox] = React.useState(-1)
  const [copied, setCopied] = React.useState(false)
  if (!site) return <><TopBar title="ไม่พบงาน" /><p className="p-6 text-center text-sm text-muted-foreground">ไม่พบหน้างาน #{code}</p></>

  const rs = reportsOf(site.id).map((r) => ({ ...r, urls: r.photoUrls ?? samplePhotos(r.id, r.photos) }))
  const allPhotos = rs.flatMap((r) => r.urls)
  const owner = repById.get(site.repId)!
  const canEdit = site.repId === ME.id && site.status === 'following'
  const od = overdueDays(site)
  const facts = ([
    ['นัดตามต่อ', site.status === 'following' && site.nextFollowUp ? `${shortDay(site.nextFollowUp)} (${relDay(site.nextFollowUp)})` : '', true],
    ['ขั้นตอน', site.stage],
    ['ผู้ตัดสินใจ', site.decisionMaker],
    ['ลูกค้า', site.customerType ? `ลูกค้า${site.customerType}` : ''],
    ['สาเหตุจบที่อื่น', site.lostReason ?? ''],
    ['ร้านที่ได้งาน', site.competitor ?? ''],
    ['เจ้าของงาน', site.repId === ME.id ? 'ฉัน' : owner.nickname],
    ['เปิดงาน', thDate(site.createdAt)],
  ] as [string, string, boolean?][]).filter(([, v]) => v)

  return (
    <div className={cn('min-h-full', canEdit ? 'pb-24' : 'pb-8')}>
      <TopBar
        title={<span className="num">#{site.siteCode}</span>}
        right={<StatusBadge status={site.status} overdue={od} className="mr-2" />}
      />

      <section className="space-y-2 px-4 pt-4 pb-4">
        <h1 className="text-xl leading-snug font-bold">{site.customerName}</h1>
        {site.contractorName && <p className="text-sm text-muted-foreground">ช่าง{site.contractorName}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-[15px]">
          {site.phone && (
            <span className="inline-flex items-center gap-1">
              <a href={`tel:${site.phone}`} className="inline-flex items-center gap-1.5 font-bold underline decoration-1 underline-offset-4">
                <Phone className="size-4" /><span className="num">{fmtPhone(site.phone)}</span>
              </a>
              <button type="button" aria-label="คัดลอกเบอร์" className="grid size-8 place-items-center rounded-full text-muted-foreground active:bg-muted"
                onClick={() => navigator.clipboard?.writeText(site.phone).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200) }).catch(() => {})}>
                <Copy className="size-3.5" />
              </button>
              {copied && <span className="text-xs text-muted-foreground">คัดลอกแล้ว</span>}
            </span>
          )}
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${site.lat},${site.lng}`} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-bold underline decoration-1 underline-offset-4">
            <Navigation className="size-4" />นำทาง
          </a>
        </div>
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 size-4 shrink-0" />{site.address ? `${site.address} ` : ''}ต.{site.tambon} อ.{site.amphoe}
        </p>
      </section>

      <dl className="mx-4 grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-2xl bg-muted/70 px-4 py-3">
        {facts.map(([k, v, wide]) => (
          <div key={k} className={wide ? 'col-span-2' : ''}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className={cn('text-sm font-bold', k === 'นัดตามต่อ' && od !== null && od > 0 && 'text-warning-ink')}>{v}</dd>
          </div>
        ))}
      </dl>

      {allPhotos.length > 0 && (
        <section className="pt-5">
          <h2 className="mb-2 px-4 text-sm font-bold">รูปหน้างาน <span className="num font-normal text-muted-foreground">({allPhotos.length})</span></h2>
          <div className="flex gap-2 overflow-x-auto px-4 no-scrollbar">
            {allPhotos.map((p, i) => (
              <button key={i} type="button" onClick={() => setLightbox(i)} className="size-20 shrink-0 overflow-hidden rounded-xl bg-muted">
                <img src={p} alt="" className="size-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="px-4 pt-6">
        <h2 className="mb-3 text-sm font-bold">ประวัติการติดตาม <span className="num font-normal text-muted-foreground">({rs.length})</span></h2>
        <ol>
          {rs.map((r, i) => (
            <li key={r.id} className="flex gap-3">
              <div className="flex flex-col items-center pt-1.5">
                <span className={cn('size-2.5 shrink-0 rounded-full',
                  r.status === 'won' ? 'bg-won' : r.status === 'lost' ? 'bg-lost' : i === 0 ? 'bg-foreground' : 'border-2 border-foreground/40 bg-background')} />
                {i < rs.length - 1 && <span className="mt-1 w-px flex-1 bg-border" />}
              </div>
              <div className="min-w-0 flex-1 pb-5">
                <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                  <span className="num font-bold text-foreground">{thDate(r.date)} {time(r.date)}</span>
                  <span>· {repById.get(r.repId)!.nickname}</span>
                  <span>· {r.type === 'new' ? 'งานใหม่' : r.stage}</span>
                </p>
                {r.status !== 'following' && <div className="mt-1"><StatusBadge status={r.status} /></div>}
                <p className="mt-1 text-sm leading-relaxed whitespace-pre-line">{r.note}</p>
                {r.lostReason && <p className="mt-1 text-xs font-bold text-danger-ink">สาเหตุ: {r.lostReason}{r.competitor ? ` · ${r.competitor}` : ''}</p>}
                {r.urls.length > 0 && (
                  <div className="mt-2 flex gap-1.5">
                    {r.urls.map((u, k) => (
                      <button key={k} type="button" onClick={() => setLightbox(allPhotos.indexOf(u))} className="size-14 overflow-hidden rounded-lg bg-muted">
                        <img src={u} alt="" className="size-full object-cover" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Lightbox open={lightbox >= 0} close={() => setLightbox(-1)} index={Math.max(lightbox, 0)} slides={allPhotos.map((src) => ({ src }))} />

      {canEdit && (
        <BottomBar>
          <Button size="xl" className="w-full" onClick={() => navigate(`/sites/${site.siteCode}/update`)}>อัปเดตงานนี้</Button>
        </BottomBar>
      )}
    </div>
  )
}
