import { apiClient } from '@/lib/api-client'
import { ADMIN_ROUTES } from '@/constants/api-routes'

export interface BillItemResponse {
  id: string
  rawName: string
  rawCode: string
  matchedRepId: string | null
  /** null = ไม่ได้อยู่กลุ่มไหน */
  lineGroupId: string | null
  /** แอดมินเลือกไม่ส่งเข้ากลุ่ม */
  noSend: boolean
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

/** ยอดของกลุ่มหนึ่งในไฟล์ และสถานะการส่ง */
export interface BillGroupTotal {
  id: string
  name: string
  notifyEnabled: boolean
  botLeft: boolean
  sentAt: string | null
  itemCount: number
  totalSales: number
  profitPct: number
}

export interface BillUploadResponse {
  id: string
  expressSourceId: string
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
  sentAt: string | null
  groups: BillGroupTotal[]
}

export interface BillUploadSummary {
  id: string
  expressSourceId: string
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

/** ยอดของ Express ชุดเดียว และกลุ่มเดียว (ไม่ระบุกลุ่ม = ทุกกลุ่ม) */
export interface BillScope {
  expressSourceId?: string
  groupId?: string
}

export interface BillPlanCode {
  rawCode: string
  rawName: string
  salesAmount: number
  /** ว่าง = ไม่ตรงกับเซลล์ในระบบ ต้องเลือกกลุ่มเอง */
  repName: string
  lineGroupId: string | null
  noSend: boolean
  /** ใช้กลุ่มเดิมของวันนั้น ไม่ใช่กลุ่มปัจจุบันของเซลล์ */
  keptGroup: boolean
}

/** ผลอ่านไฟล์ก่อนบันทึก */
export interface BillUploadPlan {
  expressSourceId: string
  expressName: string
  billDate: string
  fileName: string
  totalSales: number
  replaces: boolean
  warnings: string[]
  codes: BillPlanCode[]
  groups: { id: string; name: string; notifyEnabled: boolean }[]
}

export interface BillCodeAssignment {
  rawCode: string
  lineGroupId: string
  noSend: boolean
}

export interface BillUploadOptions {
  expressSourceId: string
  assignments: BillCodeAssignment[]
  skipNotifyGroupIds: string[]
}

function fileForm(file: File, expressSourceId: string) {
  const form = new FormData()
  form.append('file', file)
  form.append('expressSourceId', expressSourceId)
  return form
}

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } }

export const billService = {
  /** ข้อความเดียวกับที่จะส่งเข้า LINE — ไม่ส่งจริง ไม่ใช้โควตา */
  async preview(id: string, groupId?: string): Promise<string> {
    const res = await apiClient.get<{ data: { text: string } }>(`${ADMIN_ROUTES.BILL_SUMMARY_BY_ID(id)}/preview`, { params: { groupId } })
    return res.data.data.text
  },

  /** ยอดตั้งแต่วันที่ 1 ถึง to (YYYY-MM-DD) แยกเซลล์ */
  async monthByRep(to: string, scope: BillScope): Promise<BillRepMonth[]> {
    const res = await apiClient.get<{ data: BillRepMonth[] }>(ADMIN_ROUTES.BILL_SUMMARY_MONTH_BY_REP, { params: { to, ...scope } })
    return res.data.data
  },

  async plan(file: File, expressSourceId: string): Promise<BillUploadPlan> {
    const res = await apiClient.post<{ data: BillUploadPlan }>(ADMIN_ROUTES.BILL_SUMMARY_PLAN, fileForm(file, expressSourceId), MULTIPART)
    return res.data.data
  },

  async upload(file: File, options: BillUploadOptions): Promise<BillUploadResponse> {
    const form = fileForm(file, options.expressSourceId)
    form.append('assignments', JSON.stringify(options.assignments))
    form.append('skipNotifyGroupIds', JSON.stringify(options.skipNotifyGroupIds))
    const res = await apiClient.post<{ data: BillUploadResponse }>(ADMIN_ROUTES.BILL_SUMMARY_UPLOAD, form, MULTIPART)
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

  /** ไม่ระบุกลุ่ม = ทุกกลุ่มที่เปิดแจ้งเตือน แต่ละกลุ่มได้เฉพาะยอดของตัวเอง */
  async sendToLINE(id: string, groupId?: string): Promise<{ sent: string[]; failed: string[] }> {
    const res = await apiClient.post<{ data: { sent: string[]; failed: string[] } }>(
      `${ADMIN_ROUTES.BILL_SUMMARY_BY_ID(id)}/send`, undefined, { params: { groupId } },
    )
    return res.data.data
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(ADMIN_ROUTES.BILL_SUMMARY_BY_ID(id))
  },
}
