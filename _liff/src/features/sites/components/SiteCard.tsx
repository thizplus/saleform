import { Phone, PenLine } from 'lucide-react'
import { StatusBadge } from '@/components/shared'
import type { SiteBrief } from '../types'

interface SiteCardProps {
  site: SiteBrief
  onTap: () => void
  onUpdate?: () => void
  showOwner?: boolean
}

/** SiteCard — แถวเต็มกว้าง (ไม่ใช่การ์ดกรอบ) */
export function SiteCard({ site, onTap, onUpdate, showOwner }: SiteCardProps) {
  const subInfo = [
    site.amphoe && `อ.${site.amphoe}`,
    site.stage,
    site.reportCount > 0 && `ตาม ${site.reportCount} ครั้ง`,
  ].filter(Boolean).join(' · ')

  return (
    <div
      className="bg-card px-4 py-3.5 border-b border-divider active:bg-muted/50 transition-colors"
      onClick={onTap}
    >
      {/* บรรทัด 1: badge + code + (owner avatar) */}
      <div className="flex items-center gap-2 mb-1">
        <StatusBadge status={site.status} nextFollowUpDate={site.nextFollowUpDate} />
        <span className="text-xs text-muted-foreground num font-medium">#{site.siteCode}</span>
        {showOwner && site.ownerName && (
          <span className="ml-auto text-xs text-muted-foreground truncate max-w-[120px]">
            {site.ownerName}
          </span>
        )}
      </div>

      {/* บรรทัด 2: ชื่องาน */}
      <p className="text-base font-semibold truncate">{site.customerName || 'ไม่ระบุชื่อ'}</p>

      {/* บรรทัด 3: อำเภอ + ขั้นตอน + ตาม N ครั้ง */}
      {subInfo && (
        <p className="text-[13px] text-muted-foreground mt-0.5 truncate">{subInfo}</p>
      )}

      {/* ปุ่ม (เฉพาะ sales view ที่มี onUpdate) */}
      {onUpdate && (
        <div className="flex gap-2 mt-3" onClick={(e) => e.stopPropagation()}>
          {site.phone ? (
            <a
              href={`tel:${site.phone}`}
              className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-[10px] border border-border text-sm font-medium hover:bg-muted transition-colors"
            >
              <Phone className="size-4" />
              โทร
            </a>
          ) : (
            <span className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-[10px] border border-border text-sm text-muted-foreground opacity-50">
              <Phone className="size-4" />
              โทร
            </span>
          )}
          <button
            onClick={onUpdate}
            className="flex-[1.4] flex items-center justify-center gap-1.5 h-10 rounded-[10px] border border-border text-sm font-medium text-primary hover:bg-muted transition-colors"
          >
            <PenLine className="size-4" />
            อัปเดตงาน
          </button>
        </div>
      )}
    </div>
  )
}
