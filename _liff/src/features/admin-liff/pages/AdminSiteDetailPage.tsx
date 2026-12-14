import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Phone,
  Navigation,
  MapPin,
  Pencil,
  Image as ImageIcon,
  Eye,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AppBar, StatusBadge } from '@/components/shared'
import { PhotoLightbox } from '@/components/shared/PhotoLightbox'
import { formatThaiDate, formatPhone, formatRelativeDay } from '@/lib/format-th'
import { useSiteDetail } from '@/features/sites/hooks'
import { InfoRow } from '@/features/sites/components/InfoRow'
import { ReportTimeline } from '@/features/sites/components/ReportTimeline'
import { ContactList } from '@/features/sites/components/ContactList'
import type { PhotoBrief } from '@/features/sites/types'

/** Admin — รายละเอียดหน้างาน (เห็นทุกงาน, แก้ไขได้เสมอ) */
export function AdminSiteDetailPage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const { data: site, isLoading } = useSiteDetail(code || '')
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-background flex flex-col">
        <AppBar title="..." onBack={() => navigate('/')} />
        <div className="flex-1 space-y-2 mt-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-card px-4 py-4">
              <div className="h-20 bg-muted rounded-[10px] animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!site) {
    return (
      <div className="min-h-dvh bg-background flex flex-col items-center justify-center gap-3 px-4">
        <p className="text-muted-foreground">ไม่พบข้อมูลงาน</p>
        <Button variant="outline" onClick={() => navigate('/')}>กลับหน้าแรก</Button>
      </div>
    )
  }

  const allPhotos: PhotoBrief[] = [
    ...(site.photos || []),
    ...(site.reports || []).flatMap((r) => r.photos || []),
  ].filter((p, i, arr) => arr.findIndex((x) => x.id === p.id) === i)

  function openPhoto(photoId: string) {
    const idx = allPhotos.findIndex((p) => p.id === photoId)
    setLightboxIndex(idx >= 0 ? idx : 0)
    setLightboxOpen(true)
  }

  const hasLocation = site.lat && site.lng
  const mapsUrl = site.mapsUrl || (hasLocation ? `https://www.google.com/maps?q=${site.lat},${site.lng}` : '')

  return (
    <div className="min-h-dvh bg-background flex flex-col pb-20">
      {/* Header */}
      <AppBar
        title={`#${site.siteCode}`}
        onBack={() => window.history.length > 1 ? navigate(-1) : navigate('/')}
        right={
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Eye className="size-3" /> ดูอย่างเดียว
          </span>
        }
      />

      {/* แผนที่ — พื้นลาย + หมุด */}
      {hasLocation && (
        <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
          className="block w-full h-[140px] bg-muted relative overflow-hidden">
          <div className="absolute inset-0 opacity-10"
            style={{ backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, currentColor 10px, currentColor 11px)' }} />
          <div className="absolute inset-0 flex items-center justify-center">
            <MapPin className="size-10 text-primary" />
          </div>
        </a>
      )}

      {/* ข้อมูลหลัก */}
      <div className="bg-card px-4 py-4 space-y-3">
        <StatusBadge status={site.status} nextFollowUpDate={site.nextFollowUpDate} />
        <h2 className="text-[21px] font-bold leading-tight">{site.customerName || 'ไม่ระบุชื่อ'}</h2>
        {(site.tambon || site.amphoe || site.province) && (
          <p className="text-sm text-muted-foreground">
            {[site.tambon && `ต.${site.tambon}`, site.amphoe && `อ.${site.amphoe}`, site.province && `จ.${site.province}`].filter(Boolean).join(' ')}
          </p>
        )}

        {/* 2 ปุ่ม (2:1) */}
        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
          {site.phone ? (
            <a href={`tel:${site.phone}`}
              className="flex-[2] flex items-center justify-center gap-1.5 h-12 rounded-[10px] border border-border text-sm font-medium hover:bg-muted transition-colors">
              <Phone className="size-4" />
              <span className="num">{formatPhone(site.phone)}</span>
            </a>
          ) : (
            <span className="flex-[2] flex items-center justify-center gap-1.5 h-12 rounded-[10px] border border-border text-sm text-muted-foreground opacity-50">
              <Phone className="size-4" /> ไม่มีเบอร์
            </span>
          )}
          {hasLocation && (
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 h-12 rounded-[10px] border border-border text-sm font-medium hover:bg-muted transition-colors">
              <Navigation className="size-4" />
              นำทาง
            </a>
          )}
        </div>
      </div>

      {/* Key-value rows */}
      <div className="bg-card px-4 py-3 mt-2">
        <InfoRow label="เจ้าของงาน (เซลล์)" value={site.ownerName} />
        {site.contractorName && <InfoRow label="ช่าง" value={site.contractorName} />}
        {site.stage && <InfoRow label="ขั้นตอน" value={site.stage} />}
        {site.nextFollowUpDate && (
          <InfoRow label="นัดติดตาม" value={`${formatThaiDate(site.nextFollowUpDate)} (${formatRelativeDay(site.nextFollowUpDate)})`} valueClass="num" />
        )}
        {site.expectedOrderDate && <InfoRow label="คาดว่าจะสั่ง" value={formatThaiDate(site.expectedOrderDate)} valueClass="num" />}
        {site.lostReason && <InfoRow label="สาเหตุจบที่อื่น" value={site.lostReason} />}
        {site.competitor && <InfoRow label="ร้านที่ได้งาน" value={site.competitor} />}
        <InfoRow label="สร้างเมื่อ" value={formatThaiDate(site.createdAt)} valueClass="num" />
      </div>

      {/* ผู้ติดต่อ */}
      {site.contacts?.length > 0 && (
        <div className="mt-2"><ContactList contacts={site.contacts} /></div>
      )}

      {/* Timeline */}
      {site.reports?.length > 0 && (
        <div className="mt-2"><ReportTimeline reports={site.reports} onPhotoClick={openPhoto} /></div>
      )}

      {/* รูปทั้งหมด */}
      {site.photos?.length > 0 && (
        <div className="bg-card px-4 py-4 mt-2">
          <h3 className="text-base font-semibold mb-3 flex items-center gap-1.5">
            <ImageIcon className="size-4" /> รูปภาพ ({site.photos.length})
          </h3>
          <div className="grid grid-cols-3 gap-1.5">
            {site.photos.map((photo) => (
              <button key={photo.id} onClick={() => openPhoto(photo.id)} className="aspect-square rounded-[10px] overflow-hidden bg-muted">
                <img src={photo.thumbUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      )}

      <PhotoLightbox photos={allPhotos} initialIndex={lightboxIndex} open={lightboxOpen} onClose={() => setLightboxOpen(false)} />

      {/* Bottom — secondary button */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border shadow-[0_-6px_16px_rgba(0,0,0,0.05)] px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]">
        <Button variant="outline" onClick={() => navigate(`/sites/${site.siteCode}/edit`)} size="lg" className="w-full">
          <Pencil className="size-4 mr-1.5" /> แก้ไขข้อมูล
        </Button>
      </div>
    </div>
  )
}
