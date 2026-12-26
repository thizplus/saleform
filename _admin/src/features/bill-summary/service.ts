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

/** ยอดสะสมเดือนของรหัสหนึ่ง (หักลดหนี้แล้ว) */
export interface BillRepMonth {
  rawCode: string
  rawName: string
  billCount: number
  /** ยอดสุทธิ = grossSales - creditNoteAmount */
  totalSales: number
  grossSales: number
  creditNoteAmount: number
  days: { date: string; salesAmount: number; billCount: number; grossSales: number; creditNoteAmount: number }[]
}

export const billService = {
  /** ข้อความเดียวกับที่จะส่งเข้า LINE — ไม่ส่งจริง ไม่ใช้โควตา */
  async preview(id: string): Promise<string> {
    const res = await apiClient.get<{ data: { text: string } }>(`${ADMIN_ROUTES.BILL_SUMMARY_BY_ID(id)}/preview`)
    return res.data.data.text
  },

  /** ยอดตั้งแต่วันที่ 1 ถึง to (YYYY-MM-DD) แยกเซลล์ */
  async monthByRep(to: string): Promise<BillRepMonth[]> {
    const res = await apiClient.get<{ data: BillRepMonth[] }>(ADMIN_ROUTES.BILL_SUMMARY_MONTH_BY_REP, { params: { to } })
    return res.data.data
  },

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
