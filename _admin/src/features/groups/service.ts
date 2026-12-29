import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

export interface LineGroup {
  id: string
  groupId: string
  groupName: string
  /** Express ที่กลุ่มนี้ใช้ (null = ยังไม่ได้เลือก) */
  expressSourceId: string | null
  memberCount: number
  repCount: number
  /** รับแจ้งเตือนอัปโหลดและสรุปบิล */
  notifyEnabled: boolean
  /** HH:MM, ว่าง = ไม่ส่งสรุปอัตโนมัติ */
  summaryTime: string
  /** บอทไม่อยู่ในกลุ่มแล้ว */
  leftAt: string | null
  createdAt: string
}

export interface GroupSettings {
  expressSourceId: string
  /** เซลล์ทั้งหมดของกลุ่ม */
  repIds: string[]
  notifyEnabled: boolean
  summaryTime: string
}

export interface RefreshResult {
  updated: number
  left: number
  failed: number
  /** เซลล์ที่ย้ายกลุ่มตาม LINE */
  members: { moved: { name: string; groupName: string }[]; failed: number }
}

export const groupService = {
  async list() {
    const res = await apiClient.get<{ data: LineGroup[] }>(ADMIN_ROUTES.GROUPS)
    return res.data.data
  },
  async configure(id: string, data: GroupSettings) {
    await apiClient.put(ADMIN_ROUTES.GROUP_SETTINGS(id), data)
  },
  async remove(id: string) {
    await apiClient.delete(ADMIN_ROUTES.GROUP_BY_ID(id))
  },
  async refresh() {
    const res = await apiClient.post<{ data: RefreshResult }>(ADMIN_ROUTES.GROUPS_REFRESH)
    return res.data.data
  },
}
