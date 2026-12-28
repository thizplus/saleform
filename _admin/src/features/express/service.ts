import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

export interface ExpressSource {
  id: string
  name: string
  isActive: boolean
  /** เลขขึ้นต้นรหัสของหน้าร้านและกรณีพิเศษในไฟล์บิล (ว่าง = ไม่มี) */
  storePrefix: string
  specialPrefix: string
  billCount: number
  /** YYYY-MM-DD, ว่าง = ยังไม่มีบิล */
  lastBillDate: string
}

export interface ExpressInput {
  name: string
  storePrefix: string
  specialPrefix: string
}

export const expressService = {
  async list() {
    const res = await apiClient.get<{ data: ExpressSource[] }>(ADMIN_ROUTES.EXPRESS)
    return res.data.data
  },
  async create(data: ExpressInput) {
    await apiClient.post(ADMIN_ROUTES.EXPRESS, data)
  },
  async update(id: string, data: Partial<ExpressInput> & { isActive?: boolean }) {
    await apiClient.patch(ADMIN_ROUTES.EXPRESS_BY_ID(id), data)
  },
}
