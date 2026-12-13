import { Users } from 'lucide-react'
import { formatPhone } from '@/lib/format-th'
import type { ContactBrief } from '../types'

export function ContactList({ contacts }: { contacts: ContactBrief[] }) {
  if (!contacts.length) return null

  return (
    <div className="px-4 pt-4">
      <h3 className="text-sm font-bold mb-2 flex items-center gap-1.5">
        <Users className="size-4" />
        ผู้ติดต่อ ({contacts.length})
      </h3>
      <div className="space-y-2">
        {contacts.map((c) => (
          <div key={c.id} className="border rounded-xl px-3 py-2.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{c.name || 'ไม่ระบุชื่อ'}</span>
              {c.phone && (
                <a href={`tel:${c.phone}`} className="text-xs text-primary num">{formatPhone(c.phone)}</a>
              )}
            </div>
            <div className="flex gap-3 text-xs text-muted-foreground">
              {c.role && <span>{c.role}</span>}
              {c.contactType && <span>· {c.contactType}</span>}
              {c.authority && <span>· {c.authority}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
