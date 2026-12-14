import { Phone, User } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatPhone } from '@/lib/format-th'
import type { ContactBrief } from '../types'

export function ContactList({ contacts }: { contacts: ContactBrief[] }) {
  if (!contacts.length) return null

  return (
    <div className="bg-card px-4 py-4">
      <h3 className="text-base font-semibold mb-3">ผู้ติดต่อ ({contacts.length})</h3>
      <div className="space-y-3">
        {contacts.map((c, idx) => (
          <div key={c.id} className="flex items-start gap-3">
            {/* Avatar */}
            <div className="size-10 rounded-full bg-muted flex items-center justify-center shrink-0">
              <User className="size-5 text-muted-foreground" />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium truncate">{c.name || 'ไม่ระบุชื่อ'}</span>
                {idx === 0 && <Badge variant="default" className="text-[10px] h-4 px-1.5">หลัก</Badge>}
              </div>
              <p className="text-[13px] text-muted-foreground mt-0.5">
                {[c.role, c.authority, c.phone && formatPhone(c.phone)].filter(Boolean).join(' · ')}
              </p>
            </div>

            {/* Call button */}
            {c.phone && (
              <a
                href={`tel:${c.phone}`}
                className="size-9 grid place-items-center rounded-[10px] border border-border hover:bg-muted transition-colors shrink-0"
                aria-label={`โทรหา ${c.name}`}
              >
                <Phone className="size-4" />
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
