import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

export interface ExpressSource {
  id: string
  name: string
  isActive: boolean
  /** ไฟล์บิลที่อัปโหลดตอนนี้เข้าชุดนี้ */
  isDefault: boolean
  billCount: number
  /** YYYY-MM-DD, ว่าง = ยังไม่มีบิล */
  lastBillDate: string
}

export const expressService = {
  async list() {
    const res = await apiClient.get<{ data: ExpressSource[] }>(ADMIN_ROUTES.EXPRESS)
    return res.data.data
  },
  async create(name: string) {
    await apiClient.post(ADMIN_ROUTES.EXPRESS, { name })
  },
  async update(id: string, data: { name?: string; isActive?: boolean }) {
    await apiClient.patch(ADMIN_ROUTES.EXPRESS_BY_ID(id), data)
  },
}
