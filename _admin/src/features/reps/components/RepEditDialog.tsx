import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import type { RepBrief } from '@/features/analytics'
import { useLineGroups } from '@/features/groups'
import { apiErrorMessage } from '@/lib/api-error'
import { useUpdateRep, useAmphoeOptions } from '../hooks'

const ROLE_ITEMS = [
  { value: 'sales', label: 'เซลล์' },
  { value: 'surveyor', label: 'สำรวจ (Surveyor)' },
]

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  rep: RepBrief
  mode: 'approve' | 'edit'
}

export function RepEditDialog({ open, onOpenChange, rep, mode }: Props) {
  const updateRep = useUpdateRep()
  const amphoeList = useAmphoeOptions()
  const { data: groups } = useLineGroups()

  const [nickname, setNickname] = React.useState('')
  const [employeeCode, setEmployeeCode] = React.useState('')
  const [area, setArea] = React.useState('')
  const [role, setRole] = React.useState('sales')
  const [isAdmin, setIsAdmin] = React.useState(false)
  const [lineGroupId, setLineGroupId] = React.useState('')

  // Reset form เมื่อเปิด dialog
  React.useEffect(() => {
    if (open) {
      setNickname(rep.nickname || rep.displayName || '')
      setEmployeeCode(rep.employeeCode || '')
      setArea(rep.area || '')
      setRole(rep.role || 'sales')
      setIsAdmin(rep.isAdmin || false)
      setLineGroupId(rep.lineGroupId || '')
    }
  }, [open, rep])

  const isApprove = mode === 'approve'
  // แอดมินไม่ต้องอยู่กลุ่ม
  const inGroup = !isAdmin
  // เซลล์ใหม่ต้องเลือกกลุ่มก่อนอนุมัติ (ถ้ามีกลุ่มให้เลือก)
  const needsGroup = isApprove && inGroup && !lineGroupId && groups?.length !== 0
  const canSubmit = nickname.trim() && area.trim() && !needsGroup && !updateRep.isPending
  const groupItems = [
    { value: '', label: 'ยังไม่มีกลุ่ม' },
    ...(groups ?? []).map((g) => ({ value: g.id, label: g.groupName || 'ไม่มีชื่อกลุ่ม' })),
  ]

  function handleSubmit() {
    if (!canSubmit) return

    const group = inGroup ? lineGroupId : ''
    const data = isApprove
      ? { nickname: nickname.trim(), employeeCode: employeeCode.trim(), area: area.trim(), role, status: 'active', isAdmin, lineGroupId: group }
      : { nickname: nickname.trim(), employeeCode: employeeCode.trim(), area: area.trim(), role, isAdmin, lineGroupId: group }

    updateRep.mutate(
      { id: rep.id, data },
      {
        onSuccess: () => {
          toast.success(isApprove ? 'อนุมัติเซลล์แล้ว' : 'บันทึกแล้ว')
          onOpenChange(false)
        },
        onError: (err) => {
          toast.error(apiErrorMessage(err, 'เกิดข้อผิดพลาด กรุณาลองใหม่'))
        },
      },
    )
  }

  function toggleAmphoe(a: string) {
    // area เป็น comma-separated string เช่น "เมือง, บ้านบึง"
    const current = area ? area.split(',').map(s => s.trim()).filter(Boolean) : []
    const idx = current.indexOf(a)
    if (idx >= 0) {
      current.splice(idx, 1)
    } else {
      current.push(a)
    }
    setArea(current.join(', '))
  }

  const selectedAmphoes = area ? area.split(',').map(s => s.trim()).filter(Boolean) : []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isApprove ? 'อนุมัติเซลล์' : 'แก้ไขเซลล์'}</DialogTitle>
          <DialogDescription>
            {isApprove
              ? `กำหนดชื่อเล่นและพื้นที่ให้ ${rep.displayName} ก่อนอนุมัติ`
              : `แก้ไขข้อมูล ${rep.nickname || rep.displayName}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Nickname */}
          <div className="space-y-1.5">
            <Label htmlFor="rep-nickname">ชื่อเล่น *</Label>
            <Input
              id="rep-nickname"
              value={nickname}
              onChange={e => setNickname(e.target.value)}
              placeholder="เช่น บอม"
            />
          </div>

          {/* Employee Code */}
          <div className="space-y-1.5">
            <Label htmlFor="rep-code">รหัสเซลล์</Label>
            <Input
              id="rep-code"
              value={employeeCode}
              onChange={e => setEmployeeCode(e.target.value)}
              placeholder="เช่น S001"
            />
          </div>

          {/* กลุ่ม LINE */}
          {inGroup && (
            <div className="space-y-1.5">
              <Label>กลุ่ม LINE{isApprove && ' *'}</Label>
              <Select items={groupItems} value={lineGroupId} onValueChange={(v) => setLineGroupId(v ?? '')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {groupItems.map((g) => (
                    <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Role */}
          <div className="space-y-1.5">
            <Label>บทบาท</Label>
            <Select items={ROLE_ITEMS} value={role} onValueChange={setRole}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLE_ITEMS.map((r) => (
                  <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Admin LIFF */}
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <Label htmlFor="rep-admin" className="text-sm font-medium">แอดมิน LIFF</Label>
              <p className="text-xs text-muted-foreground">เห็นทุกใบงาน + แก้ไขได้ทั้งหมด</p>
            </div>
            <Switch id="rep-admin" checked={isAdmin} onCheckedChange={setIsAdmin} />
          </div>

          {/* Area - Amphoe chips */}
          <div className="space-y-1.5">
            <Label>พื้นที่รับผิดชอบ *</Label>
            {amphoeList.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {amphoeList.map(a => {
                  const selected = selectedAmphoes.includes(a)
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleAmphoe(a)}
                      className={
                        selected
                          ? 'rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background transition-colors'
                          : 'rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground hover:text-foreground'
                      }
                    >
                      {a}
                    </button>
                  )
                })}
              </div>
            ) : (
              <Input
                value={area}
                onChange={e => setArea(e.target.value)}
                placeholder="เช่น เมือง, บ้านบึง"
              />
            )}
            {selectedAmphoes.length > 0 && (
              <p className="text-xs text-muted-foreground">
                เลือกแล้ว {selectedAmphoes.length} อำเภอ: {area}
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {updateRep.isPending ? 'กำลังบันทึก...' : isApprove ? 'อนุมัติ' : 'บันทึก'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
