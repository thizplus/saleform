import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

export interface SiteBrief {
  siteCode: string
  customerName: string
  customerType: string
  contractorName: string
  phone: string
  status: string
  stage: string
  amphoe: string
  tambon: string
  province: string
  postcode: string
  nextFollowUpDate: string | null
  lastReportAt: string | null
  ownerName: string
  ownerId: string
  ownerRole: string
  lineGroupId: string | null
  reportCount: number
  lastNote: string
  createdAt: string
}

export interface StatusCounts {
  following: number
  won: number
  lost: number
  cancelled: number
  all: number
}

export interface SiteListResponse {
  sites: SiteBrief[]
  total: number
  page: number
  limit: number
  statusCounts?: StatusCounts
}

export interface SiteListParams {
  tab?: string
  q?: string
  status?: string
  repId?: string
  groupId?: string
  amphoe?: string
  stage?: string
  repRole?: string
  page?: number
  limit?: number
}

export interface PhotoBrief {
  id: string
  thumbUrl: string
  fullUrl: string
}

export interface ReportBrief {
  id: string
  reportType: string
  note: string
  jobType: string
  jobTypeOther: string
  jobDetail: string
  closeStatus: string
  closeAmount: number
  closeReason: string
  closeReasonOther: string
  stage: string
  status: string
  repName: string
  /** แอดมินที่กรอกแทนเจ้าของงานผ่าน LIFF */
  recordedBy?: string
  reportDate: string
  photos: PhotoBrief[]
}

export interface SiteDetail {
  siteCode: string
  customerName: string
  customerType: string
  contractorName: string
  phone: string
  lat: number | null
  lng: number | null
  address: string
  tambon: string
  amphoe: string
  province: string
  postcode: string
  stage: string
  status: string
  lostReason: string
  competitor: string
  expectedOrderDate: string | null
  nextFollowUpDate: string | null
  ownerName: string
  ownerId: string
  lineGroupId: string | null
  canEdit: boolean
  mapsUrl: string
  createdAt: string
  reports: ReportBrief[]
  photos: PhotoBrief[]
}

export const siteService = {
  async getList(params?: SiteListParams): Promise<SiteListResponse> {
    const res = await apiClient.get<{ data: SiteListResponse }>(ADMIN_ROUTES.SITES, { params })
    return res.data.data
  },

  async getByCode(code: string): Promise<SiteDetail> {
    const res = await apiClient.get<{ data: SiteDetail }>(ADMIN_ROUTES.SITE_BY_CODE(code))
    return res.data.data
  },

  async updateSite(code: string, data: Record<string, unknown>) {
    const res = await apiClient.patch<{ data: { updated: boolean } }>(ADMIN_ROUTES.SITE_BY_CODE(code), data)
    return res.data.data
  },

  async addNote(code: string, data: { note: string; stage?: string; nextFollowUpDate?: string }) {
    const res = await apiClient.post<{ data: { created: boolean } }>(`${ADMIN_ROUTES.SITE_BY_CODE(code)}/notes`, data)
    return res.data.data
  },

  async updateReport(code: string, reportId: string, data: { note?: string; stage?: string; jobType?: string; jobDetail?: string }) {
    const res = await apiClient.patch<{ data: { updated: boolean } }>(`${ADMIN_ROUTES.SITE_BY_CODE(code)}/reports/${reportId}`, data)
    return res.data.data
  },

  async bulkAssign(siteCodes: string[], repId: string) {
    const res = await apiClient.post<{ data: { assigned: number } }>(`${ADMIN_ROUTES.SITES}/bulk-assign`, { siteCodes, repId })
    return res.data.data
  },
}
