import * as React from 'react'
import { RefreshCw, Settings, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, PageHeader } from '@/components/shared'
import { useReps } from '@/features/analytics'
import { useExpressSources } from '@/features/express'
import { isAdminRep } from '@/lib/rep'
import { apiErrorMessage } from '@/lib/api-error'
import { GroupSettingsDialog } from '../components/GroupSettingsDialog'
import { useDeleteGroup, useLineGroups, useRefreshGroups } from '../hooks'
import type { LineGroup } from '../service'

function GroupStatus({ group }: { group: LineGroup }) {
  if (group.leftAt) return <Badge variant="destructive">บอทออกจากกลุ่มแล้ว</Badge>
  return (
    <>
      {group.notifyEnabled ? <Badge>{group.summaryTime ? `ส่งสรุป ${group.summaryTime} น.` : 'เปิดแจ้งเตือน'}</Badge> : <Badge variant="secondary">ยังไม่เปิดแจ้งเตือน</Badge>}
      {!group.expressSourceId && <Badge variant="outline">ยังไม่ได้เลือก Express</Badge>}
      {group.repCount === 0 && <Badge variant="outline">ยังไม่ได้จัดเซลล์</Badge>}
    </>
  )
}

export function GroupsPage() {
  const { data: groups, isLoading, isError } = useLineGroups()
  const { data: reps } = useReps()
  const { data: sources } = useExpressSources()
  const refresh = useRefreshGroups()
  const deleteGroup = useDeleteGroup()

  const [target, setTarget] = React.useState<LineGroup | null>(null)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)

  const ungrouped = (reps ?? []).filter((r) => r.status === 'active' && !r.lineGroupId && !isAdminRep(r))

  const nameOf = (r: { nickname: string; displayName: string }) => r.nickname || r.displayName
  const issues = (reps ?? []).filter((r) => r.status === 'active' && r.lineGroupStatus && !isAdminRep(r))

  function handleRefresh() {
    refresh.mutate(undefined, {
      onSuccess: (r) => {
        const parts = [`อัปเดต ${r.updated} กลุ่ม`]
        if (r.left) parts.push(`บอทออกแล้ว ${r.left} กลุ่ม`)
        if (r.failed) parts.push(`ดึงไม่สำเร็จ ${r.failed} กลุ่ม`)
        for (const m of r.members.moved) parts.push(`ย้าย ${m.name} ไป ${m.groupName}`)
        if (r.members.failed) parts.push(`เช็คกลุ่มของเซลล์ไม่สำเร็จ ${r.members.failed} คน`)
        if (r.failed || r.members.failed) toast.warning(parts.join(' · '))
        else toast.success(parts.join(' · '))
      },
      onError: (err) => toast.error(apiErrorMessage(err, 'ดึงข้อมูลจาก LINE ไม่สำเร็จ')),
    })
  }

  function handleDelete() {
    if (!target) return
    deleteGroup.mutate(target.id, {
      onSuccess: () => {
        toast.success('ลบกลุ่มแล้ว')
        setDeleteOpen(false)
      },
      onError: (err) => toast.error(apiErrorMessage(err, 'ลบไม่สำเร็จ')),
    })
  }

  return (
    <>
      <PageHeader title="กลุ่ม LINE" description="เชิญบอทเข้ากลุ่ม LINE แล้วกลุ่มจะขึ้นที่นี่เอง เมื่อตั้งค่า Express แล้ว เซลล์ที่ย้ายกลุ่มใน LINE จะย้ายที่นี่ให้อัตโนมัติ">
        <Button variant="outline" onClick={handleRefresh} disabled={refresh.isPending}>
          <RefreshCw className={refresh.isPending ? 'size-4 animate-spin' : 'size-4'} />
          อัปเดตจาก LINE
        </Button>
      </PageHeader>

      {ungrouped.length > 0 && (
        <p className="rounded-lg border bg-muted/50 px-4 py-3 text-sm">
          ยังไม่มีกลุ่ม {ungrouped.length} คน: {ungrouped.map((r) => r.nickname || r.displayName).join(', ')}
        </p>
      )}

      {issues.length > 0 && (
        <div className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
          {issues.map((r) => {
            const current = groups?.find((g) => g.id === r.lineGroupId)?.groupName
            return (
              <p key={r.id}>
                <b>{nameOf(r)}</b>{' '}
                {r.lineGroupStatus === 'multiple'
                  ? 'อยู่ในกลุ่ม LINE มากกว่า 1 กลุ่ม — ให้ออกจากกลุ่มที่ไม่ใช้'
                  : 'ไม่อยู่ในกลุ่ม LINE ไหนเลย — เชิญเข้ากลุ่มที่ถูกต้อง'}
                <span className="text-muted-foreground"> (ตอนนี้นับเป็น {current ?? 'ยังไม่มีกลุ่ม'})</span>
              </p>
            )
          })}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-lg border">
          {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-20 border-b last:border-b-0" />)}
        </div>
      ) : isError ? (
        <Empty>โหลดกลุ่มไม่สำเร็จ ลองรีเฟรชหน้า</Empty>
      ) : !groups?.length ? (
        <Empty>ยังไม่มีกลุ่ม — เชิญบอทเข้ากลุ่ม LINE</Empty>
      ) : (
        <div className="divide-y rounded-lg border">
          {groups.map((g) => {
            const express = sources?.find((s) => s.id === g.expressSourceId)
            const members = (reps ?? []).filter((r) => r.lineGroupId === g.id && !isAdminRep(r))
            return (
              <div key={g.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{g.groupName || 'ไม่มีชื่อกลุ่ม'}</span>
                    <GroupStatus group={g} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {express && <>{express.name} · </>}
                    เซลล์ {g.repCount} คน
                    {members.length > 0 && <>: {members.map((r) => r.nickname || r.displayName).join(', ')}</>}
                    {g.memberCount > 0 && <> · สมาชิกในกลุ่ม {g.memberCount} คน</>}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" size="sm" onClick={() => { setTarget(g); setSettingsOpen(true) }}>
                    <Settings className="size-3.5" />ตั้งค่า
                  </Button>
                  {!g.notifyEnabled && g.repCount === 0 && (
                    <Button variant="ghost" size="icon-sm" aria-label="ลบกลุ่ม" onClick={() => { setTarget(g); setDeleteOpen(true) }}>
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <GroupSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} group={target} groups={groups ?? []} />

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>ลบกลุ่ม</DialogTitle>
            <DialogDescription>
              ลบ <b className="text-foreground">{target?.groupName || 'กลุ่มนี้'}</b> ออกจากรายการ
              ถ้าต้องการใช้อีกครั้ง ให้เอาบอทออกจากกลุ่มแล้วเชิญเข้าใหม่
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>ยกเลิก</DialogClose>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteGroup.isPending}>
              {deleteGroup.isPending ? 'กำลังลบ...' : 'ลบ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
