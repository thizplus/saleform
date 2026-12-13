import { useQuery } from '@tanstack/react-query'
import { contactService, type ContactListParams } from './service'

export const contactKeys = {
  all: ['contacts'] as const,
  list: (p?: ContactListParams) => [...contactKeys.all, 'list', p] as const,
}

export function useContacts(params?: ContactListParams) {
  return useQuery({
    queryKey: contactKeys.list(params),
    queryFn: () => contactService.list(params),
  })
}
