import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { expressService } from './service'

const EXPRESS_KEY = ['express'] as const

export function useExpressSources() {
  return useQuery({ queryKey: EXPRESS_KEY, queryFn: expressService.list })
}

export function useCreateExpress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: expressService.create,
    onSettled: () => qc.invalidateQueries({ queryKey: EXPRESS_KEY }),
  })
}

export function useUpdateExpress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string; isActive?: boolean } }) => expressService.update(id, data),
    onSettled: () => qc.invalidateQueries({ queryKey: EXPRESS_KEY }),
  })
}
