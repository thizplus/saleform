import { useQuery } from '@tanstack/react-query'
import { useGroupId } from '@/stores/group-filter'
import { checkInsService } from './service'

export const checkInKeys = {
  all: ['check-ins'] as const,
  byDate: (date: string, groupId: string | null) => [...checkInKeys.all, 'date', date, groupId] as const,
  teamSummary: (period: string, groupId: string | null) => [...checkInKeys.all, 'team', period, groupId] as const,
  repSummary: (repId: string, period: string) => [...checkInKeys.all, 'rep', repId, period] as const,
}

export function useCheckInsByDate(date: string) {
  const groupId = useGroupId()
  return useQuery({
    queryKey: checkInKeys.byDate(date, groupId),
    queryFn: () => checkInsService.listByDate(date, groupId),
  })
}

export function useTeamSummary(period: string) {
  const groupId = useGroupId()
  return useQuery({
    queryKey: checkInKeys.teamSummary(period, groupId),
    queryFn: () => checkInsService.teamSummary(period, groupId),
  })
}

export function useRepSummary(repId: string, period: string) {
  return useQuery({
    queryKey: checkInKeys.repSummary(repId, period),
    queryFn: () => checkInsService.repSummary(repId, period),
    enabled: !!repId,
  })
}
