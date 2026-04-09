import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { storageApi } from '@/api/storage'
import { storageKeys } from '@/lib/queryClient'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'
import type { CreateDataVolumeRequest } from '@/types/storage'

export function useStorageClasses() {
  return useQuery({
    queryKey: storageKeys.storageClasses(),
    queryFn: storageApi.listStorageClasses,
    staleTime: 60_000,
  })
}

export function useDataVolumes() {
  return useQuery({
    queryKey: storageKeys.dataVolumes(),
    queryFn: storageApi.listDataVolumes,
  })
}

export function useImportProgress(name: string, enabled = true) {
  return useQuery({
    queryKey: storageKeys.progress(name),
    queryFn: () => storageApi.getImportProgress(name),
    enabled: enabled && !!name,
    refetchInterval: (query) => {
      const phase = query.state.data?.phase
      return phase === 'ImportInProgress' || phase === 'ImportScheduled' ? 5_000 : false
    },
  })
}

export function useCreateDataVolume() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateDataVolumeRequest) => storageApi.createDataVolume(body),
    onSuccess: () => {
      toast.success('DataVolume created')
      qc.invalidateQueries({ queryKey: storageKeys.dataVolumes() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useDeleteDataVolume() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => storageApi.deleteDataVolume(name),
    onSuccess: () => {
      toast.success('DataVolume deleted')
      qc.invalidateQueries({ queryKey: storageKeys.dataVolumes() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}
