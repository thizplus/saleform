import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

export interface ContactItem {
  id: string
  name: string
  phone: string
  contactType: string
  authority: string
  role: string
  isPrimary: boolean
  siteCode: string
  customerName: string
  repNickname: string
  createdAt: string
}

export interface ContactListParams {
  q?: string
  repId?: string
  groupId?: string
  /** true = เฉพาะที่ซ่อนไว้ */
  hidden?: boolean
  page?: number
  limit?: number
}

export const contactService = {
  async list(params?: ContactListParams) {
    const res = await apiClient.get<{ data: ContactItem[]; meta: { total: number; page: number; limit: number } }>(
      ADMIN_ROUTES.CONTACTS,
      { params },
    )
    return res.data
  },

  /** ซ่อน/เลิกซ่อนจากหน้าผู้ติดต่อ — ใบงานยังเห็นตามปกติ */
  async setHidden(id: string, hidden: boolean) {
    await apiClient.patch(ADMIN_ROUTES.CONTACT_BY_ID(id), { hidden })
  },
}
