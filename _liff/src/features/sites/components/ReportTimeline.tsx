import { StatusBadge } from '@/components/shared'
import { formatThaiDate } from '@/lib/format-th'
import type { ReportBrief, PhotoBrief } from '../types'

export function ReportTimeline({ reports, onPhotoClick }: { reports: ReportBrief[]; onPhotoClick?: (id: string) => void }) {
  if (!reports.length) return null

  return (
    <div className="bg-card px-4 py-4">
      <h3 className="text-base font-semibold mb-3">ประวัติการติดตาม</h3>
      <div className="space-y-0">
        {reports.map((report, idx) => (
          <TimelineItem
            key={report.id}
            report={report}
            isLast={idx === reports.length - 1}
            onPhotoClick={onPhotoClick}
          />
        ))}
      </div>
    </div>
  )
}

function TimelineItem({ report, isLast, onPhotoClick }: { report: ReportBrief; isLast: boolean; onPhotoClick?: (id: string) => void }) {
  return (
    <div className="flex gap-3">
      {/* เส้น timeline */}
      <div className="flex flex-col items-center">
        <div className="size-2.5 rounded-full bg-primary mt-1.5 shrink-0" />
        {!isLast && <div className="w-px flex-1 bg-border" />}
      </div>

      {/* เนื้อหา */}
      <div className="pb-4 min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground num">
            {formatThaiDate(report.reportDate)}
          </span>
          {report.status && report.status !== 'following' && (
            <StatusBadge status={report.status} />
          )}
        </div>
        <p className="text-sm font-bold mt-0.5">{report.repName}</p>
        {report.recordedBy && (
          <p className="text-xs text-muted-foreground">บันทึกโดย {report.recordedBy}</p>
        )}
        {report.stage && (
          <p className="text-xs text-muted-foreground">ขั้นตอน: {report.stage}</p>
        )}
        {report.note && (
          <p className="text-sm mt-1 text-foreground/80">{report.note}</p>
        )}
        {report.photos?.length > 0 && (
          <div className="flex gap-1.5 mt-2 overflow-x-auto">
            {report.photos.map((photo: PhotoBrief) => (
              <button
                key={photo.id}
                onClick={() => onPhotoClick?.(photo.id)}
                className="size-16 rounded-[10px] overflow-hidden bg-muted shrink-0"
              >
                <img src={photo.thumbUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
