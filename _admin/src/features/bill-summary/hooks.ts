import { useQuery } from '@tanstack/react-query'
import { billService } from './service'

export const billKeys = {
  all: ['bill-summary'] as const,
  month: (y: number, m: number) => [...billKeys.all, 'month', y, m] as const,
  detail: (id: string) => [...billKeys.all, 'detail', id] as const,
  preview: (id: string) => [...billKeys.all, 'preview', id] as const,
  monthByRep: (to: string) => [...billKeys.all, 'month-by-rep', to] as const,
}

export function useBillsByMonth(year: number, month: number) {
  return useQuery({
    queryKey: billKeys.month(year, month),
    queryFn: () => billService.listByMonth(year, month),
  })
}

export function useBillDetail(id: string | null) {
  return useQuery({
    queryKey: billKeys.detail(id || ''),
    queryFn: () => billService.getByID(id!),
    enabled: !!id,
  })
}

export function useBillPreview(id: string) {
  return useQuery({
    queryKey: billKeys.preview(id),
    queryFn: () => billService.preview(id),
    staleTime: 0, // ข้อความรวมงานที่เซลล์อัปเดตระหว่างวันด้วย
  })
}

export function useMonthByRep(to: string) {
  return useQuery({
    queryKey: billKeys.monthByRep(to),
    queryFn: () => billService.monthByRep(to),
  })
}
