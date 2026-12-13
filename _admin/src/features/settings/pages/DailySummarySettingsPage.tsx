import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

interface DailySummaryConfig {
  enabled: boolean
  time: string
  groupId?: string
  groupIds: string[]
}

interface LineGroup {
  id: string
  groupId: string
  groupName: string
  isSalesGroup: boolean
}

function useDailySummaryConfig() {
  return useQuery({
    queryKey: ['daily-summary-config'],
    queryFn: async () => {
      const res = await apiClient.get<{ data: DailySummaryConfig }>(ADMIN_ROUTES.DAILY_SUMMARY)
      return res.data.data
    },
  })
}

function useLineGroups() {
  return useQuery({
    queryKey: ['line-groups'],
    queryFn: async () => {
      const res = await apiClient.get<{ data: LineGroup[] }>(ADMIN_ROUTES.GROUPS)
      return res.data.data
    },
  })
}

export function DailySummarySettingsPage() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useDailySummaryConfig()
  const { data: groups } = useLineGroups()

  const [enabled, setEnabled] = useState(false)
  const [time, setTime] = useState('18:00')
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [manualGroupId, setManualGroupId] = useState('')

  useEffect(() => {
    if (data) {
      setEnabled(data.enabled)
      setTime(data.time || '18:00')
      setGroupIds(data.groupIds?.length ? data.groupIds : data.groupId ? [data.groupId] : [])
    }
  }, [data])

  function toggleGroup(gid: string) {
    setGroupIds((prev) =>
      prev.includes(gid) ? prev.filter((id) => id !== gid) : [...prev, gid]
    )
  }

  function addManualGroup() {
    const gid = manualGroupId.trim()
    if (gid && !groupIds.includes(gid)) {
      setGroupIds((prev) => [...prev, gid])
      setManualGroupId('')
    }
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      await apiClient.put(ADMIN_ROUTES.DAILY_SUMMARY, { enabled, time, groupIds })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-summary-config'] })
      toast.success('บันทึกสำเร็จ')
    },
    onError: () => toast.error('บันทึกไม่สำเร็จ'),
  })

  const testMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<{ data: { sent: boolean } }>(ADMIN_ROUTES.DAILY_SUMMARY_TEST)
      return res.data.data
    },
    onSuccess: () => toast.success('ส่งทดสอบสำเร็จ! ดูในกลุ่ม LINE'),
    onError: (err) => toast.error(err instanceof Error ? err.message : 'ส่งไม่สำเร็จ'),
  })

  const deleteGroupMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${ADMIN_ROUTES.GROUPS}/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['line-groups'] })
      toast.success('ลบกลุ่มสำเร็จ')
    },
    onError: () => toast.error('ลบกลุ่มไม่สำเร็จ'),
  })

  if (isLoading) {
    return <p className="text-sm text-muted-foreground text-center py-12">กำลังโหลด...</p>
  }

  const hasGroups = groups && groups.length > 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-bold">สรุปประจำวัน</h1>
        <p className="text-sm text-muted-foreground">ตั้งค่าส่งสรุปข้อมูลรายวันเข้ากลุ่ม LINE อัตโนมัติ</p>
      </div>

      <div className="max-w-lg space-y-5">
        {/* เปิด/ปิด */}
        <div className="flex items-center justify-between rounded-lg border p-4">
          <div>
            <p className="text-sm font-bold">เปิดส่งอัตโนมัติ</p>
            <p className="text-xs text-muted-foreground">ส่งสรุปรายวันเข้ากลุ่มตามเวลาที่กำหนด</p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} />
        </div>

        {/* เวลา */}
        <div className="space-y-1.5">
          <Label>เวลาส่ง</Label>
          <Input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-40"
          />
          <p className="text-xs text-muted-foreground">ส่งทุกวันตามเวลานี้ (เวลาไทย)</p>
        </div>

        {/* Group IDs — เลือกได้หลายกลุ่ม */}
        <div className="space-y-2">
          <Label>กลุ่ม LINE ({groupIds.length} กลุ่มที่เลือก)</Label>
          {hasGroups ? (
            <div className="space-y-2">
              {groups.length > 1 && (
                <button
                  type="button"
                  className="text-xs text-primary hover:underline"
                  onClick={() =>
                    setGroupIds(
                      groupIds.length === groups.length ? [] : groups.map((g) => g.groupId)
                    )
                  }
                >
                  {groupIds.length === groups.length ? 'ยกเลิกทั้งหมด' : 'เลือกทั้งหมด'}
                </button>
              )}
              <div className="rounded-lg border divide-y">
                {groups.map((g) => (
                  <label
                    key={g.groupId}
                    className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-muted/50"
                  >
                    <input
                      type="checkbox"
                      checked={groupIds.includes(g.groupId)}
                      onChange={() => toggleGroup(g.groupId)}
                      className="size-4 rounded border-input accent-primary"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{g.groupName || 'ไม่มีชื่อกลุ่ม'}</p>
                      <p className="text-xs text-muted-foreground font-mono truncate">{g.groupId}</p>
                    </div>
                    <button
                      type="button"
                      className="text-xs text-destructive hover:underline shrink-0"
                      onClick={(e) => {
                        e.preventDefault()
                        if (confirm(`ลบกลุ่ม "${g.groupName || g.groupId}" ?`)) {
                          setGroupIds((prev) => prev.filter((id) => id !== g.groupId))
                          deleteGroupMutation.mutate(g.id)
                        }
                      }}
                    >
                      ลบ
                    </button>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                ยังไม่มีกลุ่ม — เชิญ Bot เข้ากลุ่ม LINE แล้วส่งข้อความ 1 ครั้ง ระบบจะจับกลุ่มอัตโนมัติ
              </p>
              <div className="flex gap-2">
                <Input
                  value={manualGroupId}
                  onChange={(e) => setManualGroupId(e.target.value)}
                  placeholder="Cxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="font-mono text-sm"
                  onKeyDown={(e) => e.key === 'Enter' && addManualGroup()}
                />
                <Button variant="outline" size="sm" onClick={addManualGroup} disabled={!manualGroupId.trim()}>
                  เพิ่ม
                </Button>
              </div>
              {groupIds.length > 0 && (
                <div className="space-y-1">
                  {groupIds.map((gid) => (
                    <div key={gid} className="flex items-center gap-2 text-xs font-mono bg-muted rounded px-2 py-1">
                      <span className="flex-1 truncate">{gid}</span>
                      <button
                        type="button"
                        className="text-destructive hover:underline"
                        onClick={() => setGroupIds((prev) => prev.filter((id) => id !== gid))}
                      >
                        ลบ
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? 'กำลังบันทึก...' : 'บันทึก'}
          </Button>
          <Button
            variant="outline"
            onClick={() => testMutation.mutate()}
            disabled={testMutation.isPending || groupIds.length === 0}
          >
            {testMutation.isPending ? 'กำลังส่ง...' : 'ส่งทดสอบ'}
          </Button>
        </div>
      </div>
    </div>
  )
}
