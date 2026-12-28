import { useQuery } from '@tanstack/react-query'
import { customerService, type CustomerListParams } from './service'

export const customerKeys = {
  all: ['customers'] as const,
  list: (p: CustomerListParams) => [...customerKeys.all, 'list', p] as const,
  stats: (expressId?: string) => [...customerKeys.all, 'stats', expressId] as const,
  incomplete: (expressId?: string) => [...customerKeys.all, 'incomplete-count', expressId] as const,
  repCodes: (expressId?: string) => [...customerKeys.all, 'rep-codes', expressId] as const,
}

// ทุก hook รอให้รู้ก่อนว่าดู Express ไหน — รหัสลูกค้าซ้ำกันได้ระหว่าง Express

export function useCustomers(params: CustomerListParams) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: () => customerService.list(params),
    enabled: !!params.expressSourceId,
  })
}

export function useCustomerStats(expressId?: string) {
  return useQuery({
    queryKey: customerKeys.stats(expressId),
    queryFn: () => customerService.stats(expressId),
    enabled: !!expressId,
  })
}

export function useIncompleteCount(expressId?: string) {
  return useQuery({
    queryKey: customerKeys.incomplete(expressId),
    queryFn: async () => {
      const res = await customerService.list({ tab: 'incomplete', limit: 1, expressSourceId: expressId })
      return res.meta.total
    },
    enabled: !!expressId,
  })
}

export function useCustomerRepCodes(expressId?: string) {
  return useQuery({
    queryKey: customerKeys.repCodes(expressId),
    queryFn: () => customerService.repCodes(expressId),
    enabled: !!expressId,
  })
}
