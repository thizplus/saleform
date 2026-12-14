import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

export interface CustomerPhone {
  phone: string
  name: string
  isPrimary: boolean
}

export interface CustomerItem {
  id: string
  code: string
  name: string
  phones: CustomerPhone[]
  repCode: string
  note: string
  firstSeenAt: string | null
  isComplete: boolean
  updatedAt: string
}

export interface CustomerListParams {
  q?: string
  repCode?: string
  tab?: string
  page?: number
  limit?: number
}

export interface ImportResult {
  created: number
  updated: number
  total: number
}

export const customerService = {
  async list(params?: CustomerListParams) {
    const res = await apiClient.get<{ data: CustomerItem[]; meta: { total: number; page: number; limit: number } }>(
      ADMIN_ROUTES.CUSTOMERS,
      { params },
    )
    return res.data
  },

  async importXLSX(file: File): Promise<ImportResult> {
    const formData = new FormData()
    formData.append('file', file)
    const res = await apiClient.post<{ data: ImportResult }>(ADMIN_ROUTES.CUSTOMERS_IMPORT, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data.data
  },

  async update(id: string, data: Record<string, unknown>): Promise<void> {
    await apiClient.patch(ADMIN_ROUTES.CUSTOMER_BY_ID(id), data)
  },

  async stats(): Promise<{ total: number }> {
    const res = await apiClient.get<{ data: { total: number } }>(ADMIN_ROUTES.CUSTOMERS_STATS)
    return res.data.data
  },
}
