import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useFilters } from '@/lib/filters'
import { useGroupId } from '@/stores/group-filter'
import { analyticsService, type Scope } from './service'

const keys = {
  all: ['analytics'] as const,
  summary: (from: Date, to: Date, scope: Scope, amphoe?: string | null) =>
    [...keys.all, 'summary', from.toISOString(), to.toISOString(), scope, amphoe] as const,
  byRep: (from: Date, to: Date, scope: Scope, amphoe?: string | null) =>
    [...keys.all, 'byRep', from.toISOString(), to.toISOString(), scope, amphoe] as const,
  trend: (from: Date, to: Date, bucket: string, scope: Scope, amphoe?: string | null) =>
    [...keys.all, 'trend', from.toISOString(), to.toISOString(), bucket, scope, amphoe] as const,
  byArea: (from: Date, to: Date, scope: Scope) =>
    [...keys.all, 'byArea', from.toISOString(), to.toISOString(), scope] as const,
  lostReasons: (from: Date, to: Date, scope: Scope, amphoe?: string | null) =>
    [...keys.all, 'lostReasons', from.toISOString(), to.toISOString(), scope, amphoe] as const,
  activity: (from: Date, to: Date, scope: Scope) =>
    [...keys.all, 'activity', from.toISOString(), to.toISOString(), scope] as const,
  recent: (from: Date, to: Date, scope: Scope, amphoe?: string | null) =>
    [...keys.all, 'recent', from.toISOString(), to.toISOString(), scope, amphoe] as const,
  reps: () => [...keys.all, 'reps'] as const,
}

export function useSummary() {
  const { range, repId, amphoe } = useFilters()
  const scope: Scope = { repId, groupId: useGroupId() }
  return useQuery({
    queryKey: keys.summary(range.from, range.to, scope, amphoe),
    queryFn: () => analyticsService.getSummary(range.from, range.to, scope, amphoe),
  })
}

export function useByRep() {
  const { range, amphoe } = useFilters()
  const scope: Scope = { groupId: useGroupId() }
  return useQuery({
    queryKey: keys.byRep(range.from, range.to, scope, amphoe),
    queryFn: () => analyticsService.getByRep(range.from, range.to, scope, amphoe),
  })
}

export function useTrend(bucket = 'day') {
  const { range, repId, amphoe } = useFilters()
  const scope: Scope = { repId, groupId: useGroupId() }
  return useQuery({
    queryKey: keys.trend(range.from, range.to, bucket, scope, amphoe),
    queryFn: () => analyticsService.getTrend(range.from, range.to, bucket, scope, amphoe),
  })
}

export function useByArea() {
  const { range, repId } = useFilters()
  const scope: Scope = { repId, groupId: useGroupId() }
  return useQuery({
    queryKey: keys.byArea(range.from, range.to, scope),
    queryFn: () => analyticsService.getByArea(range.from, range.to, scope),
  })
}

export function useLostReasons() {
  const { range, repId, amphoe } = useFilters()
  const scope: Scope = { repId, groupId: useGroupId() }
  return useQuery({
    queryKey: keys.lostReasons(range.from, range.to, scope, amphoe),
    queryFn: () => analyticsService.getLostReasons(range.from, range.to, scope, amphoe),
  })
}

export function useActivity() {
  const { range, repId } = useFilters()
  const scope: Scope = { repId, groupId: useGroupId() }
  return useQuery({
    queryKey: keys.activity(range.from, range.to, scope),
    queryFn: () => analyticsService.getActivity(range.from, range.to, scope),
  })
}

export function useRecentActivity() {
  const { range, repId, amphoe } = useFilters()
  const scope: Scope = { repId, groupId: useGroupId() }
  return useQuery({
    queryKey: keys.recent(range.from, range.to, scope, amphoe),
    queryFn: () => analyticsService.getRecentActivity(range.from, range.to, 12, scope, amphoe),
  })
}

export function useReps() {
  return useQuery({
    queryKey: keys.reps(),
    queryFn: () => analyticsService.getReps(),
    staleTime: 5 * 60_000,
  })
}

/** เซลล์ของกลุ่มที่เลือกดูอยู่ (ทุกกลุ่ม = ทุกคน) */
export function useGroupReps() {
  const groupId = useGroupId()
  const query = useReps()
  const data = React.useMemo(
    () => (groupId ? query.data?.filter((r) => r.lineGroupId === groupId) : query.data),
    [groupId, query.data],
  )
  return { ...query, data }
}
