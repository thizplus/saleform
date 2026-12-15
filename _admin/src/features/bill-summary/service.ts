import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

export interface BillItemResponse {
  id: string
  rawName: string
  rawCode: string
  matchedRepId: string | null
  repNickname: string
  deposit: number
  salesAmount: number
  cost: number
  profit: number
  profitPct: number
  billCount: number
  creditNoteCount: number
  creditNoteAmount: number
}

export interface BillUploadResponse {
  id: string
  billDate: string
  dateFrom: string
  dateTo: string
  fileName: string
  totalSales: number
  totalCost: number
  totalProfit: number
  profitPct: number
  itemCount: number
  items: BillItemResponse[]
  sentAt?: string | null
}

export interface BillUploadSummary {
  id: string
  billDate: string
  fileName: string
  totalSales: number
  totalProfit: number
  profitPct: number
  itemCount: number
  sentAt: string | null
}

export const billService = {
  async upload(file: File): Promise<BillUploadResponse> {
    const formData = new FormData()
    formData.append('file', file)
    const res = await apiClient.post<{ data: BillUploadResponse }>(ADMIN_ROUTES.BILL_SUMMARY_UPLOAD, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data.data
  },

  async listByMonth(year: number, month: number): Promise<BillUploadSummary[]> {
    const res = await apiClient.get<{ data: BillUploadSummary[] }>(ADMIN_ROUTES.BILL_SUMMARY, {
      params: { year, month },
    })
    return res.data.data
  },

  async getByID(id: string): Promise<BillUploadResponse> {
    const res = await apiClient.get<{ data: BillUploadResponse }>(ADMIN_ROUTES.BILL_SUMMARY_BY_ID(id))
    return res.data.data
  },

  async sendToLINE(id: string): Promise<void> {
    await apiClient.post(`${ADMIN_ROUTES.BILL_SUMMARY_BY_ID(id)}/send`)
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(ADMIN_ROUTES.BILL_SUMMARY_BY_ID(id))
  },
}
