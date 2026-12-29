import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, MessagesSquare, MoreHorizontal, Pencil, Shield, UserX, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { RepAvatar } from '@/components/shared'
import { pct } from '@/lib/fmt'
import type { RepBrief, RepAnalytics } from '@/features/analytics'
import { isAdminRep } from '@/lib/rep'
import { RepEditDialog } from './RepEditDialog'
import { useUpdateRep } from '../hooks'

interface Props {
  rep: RepBrief
  index: number
  analytics?: RepAnalytics
  /** ชื่อกลุ่ม LINE, null = ยังไม่มีกลุ่ม, undefined = ยังโหลดไม่เสร็จ */
  groupName?: string | null
}

/** แถวเซลล์ — list item layout */
export function RepCard({ rep, index, analytics, groupName }: Props) {
  const navigate = useNavigate()
  const updateRep = useUpdateRep()

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [dialogMode, setDialogMode] = React.useState<'approve' | 'edit'>('approve')

  function openApprove() {
    setDialogMode('approve')
    setDialogOpen(true)
  }

  function openEdit() {
    setDialogMode('edit')
    setDialogOpen(true)
  }

  function handleReject() {
    if (!confirm('ปฏิเสธเซลล์คนนี้?')) return
    updateRep.mutate({ id: rep.id, data: { status: 'inactive' } })
  }

  function handleDeactivate() {
    if (!confirm(`ปิดใช้งาน "${rep.nickname || rep.displayName}"? เซลล์จะเข้า LIFF ไม่ได้`)) return
    updateRep.mutate({ id: rep.id, data: { status: 'inactive' } })
  }

  function handleReactivate() {
    if (!confirm('เปิดใช้งานเซลล์คนนี้อีกครั้ง?')) return
    updateRep.mutate({ id: rep.id, data: { status: 'active' } })
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0 hover:bg-muted/30 transition-colors">
        {/* Avatar */}
        <RepAvatar name={rep.nickname || rep.displayName} index={index} size="md" />

        {/* ข้อมูลหลัก */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-bold truncate">
              {rep.nickname || rep.displayName}
            </span>
            {rep.employeeCode && (
              <span className="text-xs text-muted-foreground shrink-0">({rep.employeeCode})</span>
            )}
            {rep.role === 'surveyor' && (
              <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">สำรวจ</span>
            )}
            {rep.isAdmin && (
              <span className="shrink-0 inline-flex items-center gap-0.5 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                <Shield className="size-2.5" />แอดมิน
              </span>
            )}
            {groupName && !isAdminRep(rep) && (
              <span className="inline-flex min-w-0 items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                <MessagesSquare className="size-2.5 shrink-0" /><span className="truncate">{groupName}</span>
              </span>
            )}
            {groupName === null && rep.status === 'active' && !isAdminRep(rep) && (
              <button
                type="button"
                onClick={openEdit}
                className="shrink-0 rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive hover:bg-destructive/20"
              >
                ยังไม่มีกลุ่ม
              </button>
            )}
          </div>
          <div className="text-xs text-muted-foreground truncate">
            LINE: {rep.displayName}
            {rep.area && <> · {rep.area}</>}
          </div>
        </div>

        {/* สถิติ — เฉพาะ active ที่มี analytics */}
        {rep.status === 'active' && analytics && (
          <div className="hidden sm:flex items-center gap-4 text-center shrink-0">
            <div>
              <div className="num text-sm font-bold">{analytics.visits}</div>
              <div className="text-[10px] text-muted-foreground">วิ่งงาน</div>
            </div>
            <div>
              <div className="num text-sm font-bold">{analytics.following}</div>
              <div className="text-[10px] text-muted-foreground">ติดตาม</div>
            </div>
            <div>
              <div className="num text-sm font-bold">{pct(analytics.winRate)}</div>
              <div className="text-[10px] text-muted-foreground">ปิดได้</div>
            </div>
            <Button variant="ghost" size="xs" className="text-xs" onClick={() => navigate(`/performance/${rep.id}`)}>
              ดูผลงาน
            </Button>
          </div>
        )}

        {/* Actions */}
        {rep.status === 'active' && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="จัดการ" className="shrink-0">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={openEdit}>
                <Pencil className="size-3.5 mr-2" />แก้ไข
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDeactivate} className="text-destructive focus:text-destructive">
                <UserX className="size-3.5 mr-2" />ปิดใช้งาน
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {rep.status === 'pending' && (
          <div className="flex gap-1.5 shrink-0">
            <Button size="sm" onClick={openApprove}><Check className="size-3.5 mr-1" /> อนุมัติ</Button>
            <Button variant="outline" size="sm" onClick={handleReject} disabled={updateRep.isPending}><X className="size-3.5" /></Button>
          </div>
        )}

        {rep.status === 'inactive' && (
          <Button variant="outline" size="sm" onClick={handleReactivate} disabled={updateRep.isPending} className="shrink-0">
            เปิดใช้งาน
          </Button>
        )}
      </div>

      <RepEditDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        rep={rep}
        mode={dialogMode}
      />
    </>
  )
}
