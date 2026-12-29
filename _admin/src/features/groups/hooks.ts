import * as React from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useGroupFilter } from '@/stores/group-filter'
import { groupService, type GroupSettings } from './service'

const GROUPS_KEY = ['line-groups'] as const

export function useLineGroups() {
  return useQuery({ queryKey: GROUPS_KEY, queryFn: groupService.list })
}

/** ชื่อกลุ่มจาก id — null = ไม่มีกลุ่ม, undefined = ยังโหลดไม่เสร็จ */
export function useGroupName() {
  const { data: groups } = useLineGroups()
  return (id?: string | null) => {
    if (!groups) return undefined
    const group = groups.find((g) => g.id === id)
    return group ? group.groupName || 'ไม่มีชื่อกลุ่ม' : null
  }
}

/** เลิกกรองเมื่อกลุ่มที่เคยเลือกถูกลบ หรือเหลือกลุ่มเดียวจนไม่มีตัวเลือกให้เปลี่ยนกลับ */
export function useDropMissingGroup() {
  const { groupId, setGroupId } = useGroupFilter()
  const { data: groups } = useLineGroups()
  const missing = !!groups && !!groupId && (groups.length < 2 || !groups.some((g) => g.id === groupId))
  React.useEffect(() => {
    if (missing) setGroupId(null)
  }, [missing, setGroupId])
}

export function useConfigureGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: GroupSettings }) => groupService.configure(id, data),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: GROUPS_KEY })
      refreshAfterMove(qc)
    },
  })
}

/** เซลล์ย้ายกลุ่ม ใบงานย้ายตาม ตัวเลขแยกกลุ่มจึงเปลี่ยนทุกหน้า */
function refreshAfterMove(qc: QueryClient) {
  for (const key of ['analytics', 'admin-sites', 'contacts', 'admin-followups', 'check-ins', 'sidebar-badge']) {
    qc.invalidateQueries({ queryKey: [key] })
  }
}

export function useDeleteGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: groupService.remove,
    onSettled: () => qc.invalidateQueries({ queryKey: GROUPS_KEY }),
  })
}

export function useRefreshGroups() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: groupService.refresh,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: GROUPS_KEY })
      refreshAfterMove(qc)
    },
  })
}
