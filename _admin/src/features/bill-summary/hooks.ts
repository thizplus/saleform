import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { billService, type BillScope, type BillUploadOptions } from './service'

const billKeys = {
  all: ['bill-summary'] as const,
  month: (y: number, m: number) => [...billKeys.all, 'month', y, m] as const,
  detail: (id: string) => [...billKeys.all, 'detail', id] as const,
  preview: (id: string, groupId?: string) => [...billKeys.all, 'preview', id, groupId] as const,
  monthByRep: (to: string, scope: BillScope) => [...billKeys.all, 'month-by-rep', to, scope] as const,
}

export function useBillsByMonth(year: number, month: number) {
  return useQuery({
    queryKey: billKeys.month(year, month),
    queryFn: () => billService.listByMonth(year, month),
  })
}

export function useBillDetail(id?: string) {
  return useQuery({
    queryKey: billKeys.detail(id ?? ''),
    queryFn: () => billService.getByID(id!),
    enabled: !!id,
  })
}

export function useBillPreview(id: string, groupId?: string) {
  return useQuery({
    queryKey: billKeys.preview(id, groupId),
    queryFn: () => billService.preview(id, groupId),
    staleTime: 0, // ข้อความรวมงานที่เซลล์อัปเดตระหว่างวันด้วย
  })
}

export function useMonthByRep(to: string, scope: BillScope) {
  return useQuery({
    queryKey: billKeys.monthByRep(to, scope),
    queryFn: () => billService.monthByRep(to, scope),
    enabled: !!scope.expressSourceId,
  })
}

/** อ่านไฟล์ให้ตรวจก่อน ยังไม่บันทึก */
export function usePlanUpload() {
  return useMutation({
    mutationFn: ({ file, expressSourceId }: { file: File; expressSourceId: string }) =>
      billService.plan(file, expressSourceId),
  })
}

export function useUploadBill() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ file, options }: { file: File; options: BillUploadOptions }) => billService.upload(file, options),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: billKeys.all })
      qc.invalidateQueries({ queryKey: ['express'] })
    },
  })
}

export function useSendBill() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, groupId }: { id: string; groupId?: string }) => billService.sendToLINE(id, groupId),
    onSettled: () => qc.invalidateQueries({ queryKey: billKeys.all }),
  })
}

export function useDeleteBill() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: billService.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: billKeys.all })
      qc.invalidateQueries({ queryKey: ['express'] })
    },
  })
}
