import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { groupService, type GroupSettings } from './service'

const GROUPS_KEY = ['line-groups'] as const

export function useLineGroups() {
  return useQuery({ queryKey: GROUPS_KEY, queryFn: groupService.list })
}

export function useConfigureGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: GroupSettings }) => groupService.configure(id, data),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: GROUPS_KEY })
      qc.invalidateQueries({ queryKey: ['analytics', 'reps'] })
    },
  })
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
    onSettled: () => qc.invalidateQueries({ queryKey: GROUPS_KEY }),
  })
}
