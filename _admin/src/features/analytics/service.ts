import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'
import type {
  AnalyticsSummary, RepAnalytics, TrendPoint, AreaAnalytics,
  LostReasonsData, ActivityPoint, RecentActivityItem, RepBrief,
} from './types'

/** จำกัดข้อมูลตามเซลล์และกลุ่ม LINE */
export interface Scope {
  repId?: string | null
  groupId?: string | null
}

interface FilterParams {
  from: string
  to: string
  repId?: string
  groupId?: string
  amphoe?: string
}

function rangeParams(from: Date, to: Date, scope: Scope, amphoe?: string | null): FilterParams {
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const p: FilterParams = { from: fmt(from), to: fmt(to) }
  if (scope.repId) p.repId = scope.repId
  if (scope.groupId) p.groupId = scope.groupId
  if (amphoe) p.amphoe = amphoe
  return p
}

export const analyticsService = {
  async getSummary(from: Date, to: Date, scope: Scope, amphoe?: string | null) {
    const res = await apiClient.get<{ data: AnalyticsSummary }>(ADMIN_ROUTES.ANALYTICS_SUMMARY, { params: rangeParams(from, to, scope, amphoe) })
    return res.data.data
  },

  async getByRep(from: Date, to: Date, scope: Scope, amphoe?: string | null) {
    const res = await apiClient.get<{ data: RepAnalytics[] }>(ADMIN_ROUTES.ANALYTICS_BY_REP, { params: rangeParams(from, to, scope, amphoe) })
    return res.data.data
  },

  async getTrend(from: Date, to: Date, bucket = 'day', scope: Scope, amphoe?: string | null) {
    const params = { ...rangeParams(from, to, scope, amphoe), bucket }
    const res = await apiClient.get<{ data: TrendPoint[] }>(ADMIN_ROUTES.ANALYTICS_TREND, { params })
    return res.data.data
  },

  async getByArea(from: Date, to: Date, scope: Scope) {
    const res = await apiClient.get<{ data: AreaAnalytics[] }>(ADMIN_ROUTES.ANALYTICS_BY_AREA, { params: rangeParams(from, to, scope) })
    return res.data.data
  },

  async getLostReasons(from: Date, to: Date, scope: Scope, amphoe?: string | null) {
    const res = await apiClient.get<{ data: LostReasonsData }>(ADMIN_ROUTES.ANALYTICS_LOST_REASONS, { params: rangeParams(from, to, scope, amphoe) })
    return res.data.data
  },

  async getActivity(from: Date, to: Date, scope: Scope) {
    const res = await apiClient.get<{ data: ActivityPoint[] }>(ADMIN_ROUTES.ANALYTICS_ACTIVITY, { params: rangeParams(from, to, scope) })
    return res.data.data
  },

  async getRecentActivity(from: Date, to: Date, limit = 12, scope: Scope, amphoe?: string | null) {
    const params = { ...rangeParams(from, to, scope, amphoe), limit }
    const res = await apiClient.get<{ data: RecentActivityItem[] }>(ADMIN_ROUTES.ANALYTICS_RECENT, { params })
    return res.data.data
  },

  async getReps() {
    const res = await apiClient.get<{ data: RepBrief[] }>(ADMIN_ROUTES.REPS)
    return res.data.data
  },
}
