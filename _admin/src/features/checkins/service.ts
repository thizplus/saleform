import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

export interface CheckInRow {
  id: string
  repId: string
  repName: string
  pictureUrl: string
  checkInDate: string
  licensePlate: string
  mileage: number
  selfieUrl: string
  dailyKm: number | null
  createdAt: string
  // สรุปงานประจำวัน (เช็คอินเย็น)
  eveningMileage: number | null
  callCount: number | null
  billCount: number | null
  oldCustomerAmount: number | null
  newCustomerAmount: number | null
  eveningSummaryAt: string | null
}

export interface RepSummary {
  repId: string
  repName: string
  pictureUrl: string
  period: string
  totalKm: number
  checkInDays: number
  avgKmPerDay: number
  entries?: { date: string; mileage: number; dailyKm: number | null; licensePlate: string }[]
}

export interface TeamSummary {
  period: string
  reps: RepSummary[]
}

export const checkInsService = {
  async listByDate(date: string, groupId: string | null): Promise<CheckInRow[]> {
    const res = await apiClient.get<{ data: CheckInRow[] }>(ADMIN_ROUTES.CHECK_INS, { params: { date, groupId: groupId || undefined } })
    return res.data.data
  },

  async teamSummary(period: string, groupId: string | null): Promise<TeamSummary> {
    const res = await apiClient.get<{ data: TeamSummary }>(ADMIN_ROUTES.CHECK_INS_SUMMARY, { params: { period, groupId: groupId || undefined } })
    return res.data.data
  },

  async repSummary(repId: string, period: string): Promise<RepSummary> {
    const res = await apiClient.get<{ data: RepSummary }>(ADMIN_ROUTES.CHECK_INS_REP(repId), { params: { period } })
    return res.data.data
  },
}
