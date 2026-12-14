import { useQuery } from '@tanstack/react-query'
import { customerService, type CustomerListParams } from './service'

export const customerKeys = {
  all: ['customers'] as const,
  list: (p?: CustomerListParams) => [...customerKeys.all, 'list', p] as const,
  stats: ['customers', 'stats'] as const,
  incomplete: ['customers', 'incomplete-count'] as const,
}

export function useCustomers(params?: CustomerListParams) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: () => customerService.list(params),
  })
}

export function useCustomerStats() {
  return useQuery({
    queryKey: customerKeys.stats,
    queryFn: () => customerService.stats(),
  })
}

export function useIncompleteCount() {
  return useQuery({
    queryKey: customerKeys.incomplete,
    queryFn: async () => {
      const res = await customerService.list({ tab: 'incomplete', limit: 1 })
      return res.meta.total
    },
  })
}
