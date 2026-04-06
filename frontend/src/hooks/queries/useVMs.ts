import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { computeApi } from '@/api/compute'
import { vmKeys } from '@/lib/queryClient'
import { toast } from 'sonner'
import type { CreateVMRequest } from '@/types/vm'
import { getErrorMessage } from '@/api/client'

export function useVMs() {
  return useQuery({
    queryKey: vmKeys.list(),
    queryFn: computeApi.listVMs,
  })
}

export function useVM(name: string) {
  return useQuery({
    queryKey: vmKeys.detail(name),
    queryFn: () => computeApi.getVM(name),
    enabled: !!name,
    staleTime: 15_000,
  })
}

export function useCreateVM() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateVMRequest) => computeApi.createVM(body),
    onSuccess: (_, vars) => {
      toast.success(`VM "${vars.name}" created`)
      qc.invalidateQueries({ queryKey: vmKeys.list() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useDeleteVM() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => computeApi.deleteVM(name),
    onSuccess: (_, name) => {
      toast.success(`VM "${name}" deleted`)
      qc.invalidateQueries({ queryKey: vmKeys.list() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}
