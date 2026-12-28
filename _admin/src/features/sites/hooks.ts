import { useQuery } from '@tanstack/react-query'
import { useGroupId } from '@/stores/group-filter'
import { siteService, type SiteListParams } from './service'

export const siteKeys = {
  all: ['admin-sites'] as const,
  list: (p?: SiteListParams) => [...siteKeys.all, 'list', p] as const,
  detail: (code: string) => [...siteKeys.all, 'detail', code] as const,
}

export function useSiteList(params?: SiteListParams) {
  const scoped = { ...params, groupId: useGroupId() ?? undefined }
  return useQuery({
    queryKey: siteKeys.list(scoped),
    queryFn: () => siteService.getList(scoped),
  })
}

export function useSiteDetail(code: string) {
  return useQuery({
    queryKey: siteKeys.detail(code),
    queryFn: () => siteService.getByCode(code),
    enabled: !!code,
  })
}
