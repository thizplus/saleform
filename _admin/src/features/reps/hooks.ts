import { useMutation, useQueryClient } from '@tanstack/react-query'
import { repService, type UpdateRepPayload } from './service'
import { useOptions } from '@/features/options'

export function useUpdateRep() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateRepPayload }) =>
      repService.updateRep(id, data),
    onSuccess: () => {
      // ใบงานย้ายกลุ่มตามเซลล์
      for (const key of ['analytics', 'admin-sites', 'admin-followups', 'contacts']) qc.invalidateQueries({ queryKey: [key] })
      qc.invalidateQueries({ queryKey: ['line-groups'] })
    },
  })
}

export function useAmphoeOptions() {
  const { data } = useOptions()
  return data?.amphoes ?? []
}
