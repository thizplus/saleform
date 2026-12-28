import { useQuery } from '@tanstack/react-query'
import { useGroupId } from '@/stores/group-filter'
import { followUpService } from './service'

export const followUpKeys = {
  all: ['admin-followups'] as const,
  tab: (tab: string, groupId: string | null) => [...followUpKeys.all, tab, groupId] as const,
}

export function useFollowUps(tab: string) {
  const groupId = useGroupId()
  return useQuery({
    queryKey: followUpKeys.tab(tab, groupId),
    queryFn: () => followUpService.getByTab(tab, groupId),
  })
}
