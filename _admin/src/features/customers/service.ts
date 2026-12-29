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
  expressSourceId?: string
  tab?: string
  page?: number
  limit?: number
}

export interface ImportResult {
  created: number
  updated: number
  total: number
}

/** ผลตรวจไฟล์ก่อนนำเข้า */
export interface ImportPlan {
  expressSourceId: string
  expressName: string
  total: number
  created: number
  updated: number
  renamed: number
  phoneChanged: number
  /** ตัวอย่างชื่อที่จะเปลี่ยน (ไม่ครบทุกราย) */
  changes: { code: string; oldName: string; newName: string }[]
  /** มีเมื่อไฟล์น่าจะเป็นของ Express อื่น */
  warnings: string[]
}

export const customerService = {
  async list(params?: CustomerListParams) {
    const res = await apiClient.get<{ data: CustomerItem[]; meta: { total: number; page: number; limit: number } }>(
      ADMIN_ROUTES.CUSTOMERS,
      { params },
    )
    return res.data
  },

  async planImport(file: File, expressSourceId: string): Promise<ImportPlan> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('expressSourceId', expressSourceId)
    const res = await apiClient.post<{ data: ImportPlan }>(ADMIN_ROUTES.CUSTOMERS_IMPORT_PLAN, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data.data
  },

  async importXLSX(file: File, expressSourceId: string): Promise<ImportResult> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('expressSourceId', expressSourceId)
    const res = await apiClient.post<{ data: ImportResult }>(ADMIN_ROUTES.CUSTOMERS_IMPORT, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data.data
  },

  async update(id: string, data: Record<string, unknown>): Promise<void> {
    await apiClient.patch(ADMIN_ROUTES.CUSTOMER_BY_ID(id), data)
  },

  async stats(expressSourceId?: string): Promise<{ total: number }> {
    const res = await apiClient.get<{ data: { total: number } }>(ADMIN_ROUTES.CUSTOMERS_STATS, { params: { expressSourceId } })
    return res.data.data
  },

  /** รหัสพนักงานที่มีลูกค้าใน Express นี้ */
  async repCodes(expressSourceId?: string): Promise<string[]> {
    const res = await apiClient.get<{ data: string[] }>(ADMIN_ROUTES.CUSTOMERS_REP_CODES, { params: { expressSourceId } })
    return res.data.data
  },
}
