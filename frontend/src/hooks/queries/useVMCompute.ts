import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { computeApi } from '@/api/compute'
import { vmKeys } from '@/lib/queryClient'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'

export function useVMCPU(name: string) {
  return useQuery({
    queryKey: vmKeys.cpu(name),
    queryFn: () => computeApi.getCPU(name),
    enabled: !!name,
  })
}

export function useHotplugCPU(name: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (sockets: number) => computeApi.hotplugCPU(name, sockets),
    onSuccess: () => {
      toast.success('CPU hotplug applied')
      qc.invalidateQueries({ queryKey: vmKeys.cpu(name) })
      qc.invalidateQueries({ queryKey: vmKeys.detail(name) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useVMMemory(name: string) {
  return useQuery({
    queryKey: vmKeys.memory(name),
    queryFn: () => computeApi.getMemory(name),
    enabled: !!name,
  })
}

export function useHotplugMemory(name: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (addMemoryMb: number) => computeApi.hotplugMemory(name, addMemoryMb),
    onSuccess: () => {
      toast.success('Memory hotplug applied')
      qc.invalidateQueries({ queryKey: vmKeys.memory(name) })
      qc.invalidateQueries({ queryKey: vmKeys.detail(name) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useVMMigration(name: string) {
  return useQuery({
    queryKey: vmKeys.migration(name),
    queryFn: () => computeApi.getMigration(name),
    enabled: !!name,
    staleTime: 10_000,
  })
}

export function useStartMigration(name: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => computeApi.startMigration(name),
    onSuccess: () => {
      toast.success('Migration started')
      qc.invalidateQueries({ queryKey: vmKeys.migration(name) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useCancelMigration(name: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => computeApi.cancelMigration(name),
    onSuccess: () => {
      toast.success('Migration cancelled')
      qc.invalidateQueries({ queryKey: vmKeys.migration(name) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}
