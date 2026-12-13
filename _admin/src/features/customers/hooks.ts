import { useQuery } from '@tanstack/react-query'
import { customerService, type CustomerListParams } from './service'

export const customerKeys = {
  all: ['customers'] as const,
  list: (p?: CustomerListParams) => [...customerKeys.all, 'list', p] as const,
  stats: [...['customers'], 'stats'] as const,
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
