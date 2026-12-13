import { Phone, PenLine } from 'lucide-react'
import { StatusBadge } from '@/components/shared'
import { formatPhone } from '@/lib/format-th'
import type { SiteBrief } from '../types'

interface SiteCardProps {
  site: SiteBrief
  onTap: () => void
  onUpdate?: () => void
  showOwner?: boolean
}

export function SiteCard({ site, onTap, onUpdate, showOwner }: SiteCardProps) {
  const info = [
    showOwner && site.ownerName,
    site.amphoe && `อ.${site.amphoe}`,
    site.phone && formatPhone(site.phone),
    site.reportCount > 0 && `ตาม ${site.reportCount} ครั้ง`,
  ].filter(Boolean).join(' · ')

  return (
    <div
      className="border rounded-xl px-3 py-2.5 flex items-center gap-2.5 active:bg-muted/50 transition-colors"
      onClick={onTap}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-bold truncate">{site.customerName || 'ไม่ระบุชื่อ'}</p>
          <StatusBadge status={site.status} nextFollowUpDate={site.nextFollowUpDate} className="shrink-0" />
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">
          <span className="num font-bold text-foreground/70">#{site.siteCode}</span>
          {info && <> · {info}</>}
        </p>
      </div>

      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
        {site.phone && (
          <a
            href={`tel:${site.phone}`}
            className="size-8 grid place-items-center rounded-lg border hover:bg-muted transition-colors"
            aria-label="โทร"
          >
            <Phone className="size-3.5" />
          </a>
        )}
        {onUpdate && (
          <button
            onClick={onUpdate}
            className="size-8 grid place-items-center rounded-lg border hover:bg-muted transition-colors"
            aria-label="อัปเดต"
          >
            <PenLine className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}
