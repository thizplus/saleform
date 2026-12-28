import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useGroupId } from '@/stores/group-filter'
import { contactService, type ContactListParams } from './service'

export const contactKeys = {
  all: ['contacts'] as const,
  list: (p?: ContactListParams) => [...contactKeys.all, 'list', p] as const,
}

export function useContacts(params?: ContactListParams) {
  const scoped = { ...params, groupId: useGroupId() ?? undefined }
  return useQuery({
    queryKey: contactKeys.list(scoped),
    queryFn: () => contactService.list(scoped),
  })
}

export function useSetContactHidden() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) => contactService.setHidden(id, hidden),
    onSettled: () => queryClient.invalidateQueries({ queryKey: contactKeys.all }),
  })
}
