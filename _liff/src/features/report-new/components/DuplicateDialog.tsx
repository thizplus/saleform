import { useNavigate } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatPhone } from '@/lib/format-th'
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
} from '@/components/ui/drawer'
import type { DuplicateMatch } from '../types'

interface DuplicateDialogProps {
  open: boolean
  matches: DuplicateMatch[]
  pendingNote?: string
  pendingPhotos?: { file: File; preview: string }[]
  onForceNew: () => void
  onClose: () => void
}

export function DuplicateDialog({
  open,
  matches,
  pendingNote,
  pendingPhotos,
  onForceNew,
  onClose,
}: DuplicateDialogProps) {
  const navigate = useNavigate()

  function handleUpdateInstead(match: DuplicateMatch) {
    navigate(`/sites/${match.siteCode}/update`, {
      state: {
        prefillNote: pendingNote || '',
        prefillPhotos: pendingPhotos || [],
        fromDuplicate: true,
      },
    })
  }

  return (
    <Drawer open={open} onOpenChange={(o) => { if (!o) onClose() }} showSwipeHandle>
      <DrawerContent>
        {/* Header */}
        <div className="px-4 pt-3 pb-2 flex items-start gap-2.5">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary">
            <AlertTriangle className="size-4 text-white" />
          </span>
          <div>
            <p className="text-[17px] font-semibold">พบงานที่อาจซ้ำ</p>
            <p className="text-[13px] text-muted-foreground">
              มี {matches.length} งานที่คล้ายกัน ต้องการดำเนินการอย่างไร?
            </p>
          </div>
        </div>

        {/* Match list */}
        <div className="px-4 py-2 space-y-2 overflow-y-auto max-h-[50vh]">
          {matches.map((m) => (
            <div key={m.siteCode} className="border-b border-divider pb-3 last:border-b-0 space-y-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-0.5">
                  <span className={m.isMine ? 'text-primary font-semibold' : ''}>{m.isMine ? 'งานของฉัน' : m.ownerName}</span>
                </div>
                <p className="font-semibold text-[15px] truncate">{m.otherGroup ? 'งานของกลุ่มอื่น' : m.customerName || 'ไม่มีชื่อ'}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="num">#{m.siteCode}</span>
                  {m.phone && <> · <span className="num">{formatPhone(m.phone)}</span></>}
                  {' · '}
                  {m.reason === 'phone' ? 'เบอร์ซ้ำ' : m.reason === 'name' ? 'ชื่อคล้าย' : m.distanceM != null ? `ห่าง ${m.distanceM} ม.` : 'ตำแหน่งใกล้'}
                </p>
              </div>

              {m.isMine ? (
                <Button size="default" className="w-full" onClick={() => handleUpdateInstead(m)}>
                  อัปเดตงานนี้แทน
                </Button>
              ) : !m.otherGroup && (
                <Button variant="outline" size="default" className="w-full" onClick={() => navigate(`/sites/${m.siteCode}`)}>
                  ดูงานของ {m.ownerName}
                </Button>
              )}
            </div>
          ))}
        </div>

        <DrawerFooter className="pt-2">
          <Button variant="ghost" onClick={onForceNew} className="w-full">
            ไม่ใช่ — สร้างเป็นงานใหม่
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
