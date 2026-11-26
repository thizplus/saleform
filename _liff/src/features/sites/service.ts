import { apiClient } from '@/lib/api-client'
import { LIFF_ROUTES } from '@/constants/api-routes'
import { AUTH_ROUTES } from '@/constants/api-routes'
import type { SiteBrief, SiteDetail, SiteListParams, MyStatsData } from './types'

interface SiteListResponse {
  sites: SiteBrief[]
  total: number
  page: number
  limit: number
}

export const siteService = {
  async getList(params?: SiteListParams): Promise<SiteListResponse> {
    const res = await apiClient.get<{ data: SiteListResponse }>(LIFF_ROUTES.SITES, { params })
    return res.data.data
  },

  async getByCode(code: string): Promise<SiteDetail> {
    const res = await apiClient.get<{ data: SiteDetail }>(LIFF_ROUTES.SITE_BY_CODE(code))
    return res.data.data
  },

  async getMyStats(period: string): Promise<MyStatsData> {
    const res = await apiClient.get<{ data: MyStatsData }>(AUTH_ROUTES.ME_STATS, { params: { period } })
    return res.data.data
  },

  async updateSite(code: string, data: {
    customerName?: string
    contractorName?: string
    amphoe?: string
    stage?: string
    nextFollowUpDate?: string | null
    contacts?: { name: string; phone: string; contactType: string; authority: string; role: string }[]
  }): Promise<void> {
    await apiClient.patch(LIFF_ROUTES.SITE_BY_CODE(code), data)
  },
}
