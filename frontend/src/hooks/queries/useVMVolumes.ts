import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { storageApi } from '@/api/storage'
import { vmKeys, storageKeys } from '@/lib/queryClient'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'
import type { AttachVolumeRequest, HotplugVolumeRequest, HotplugFromPVRequest, CreateSnapshotRequest, RestoreSnapshotRequest, CloneVMRequest } from '@/types/storage'

export function useVolumes(vmName: string) {
  return useQuery({
    queryKey: vmKeys.volumes(vmName),
    queryFn: () => storageApi.listVolumes(vmName),
    enabled: !!vmName,
  })
}

export function useAttachVolume(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: AttachVolumeRequest) => storageApi.attachVolume(vmName, body),
    onSuccess: () => {
      toast.success('Volume attached')
      qc.invalidateQueries({ queryKey: vmKeys.volumes(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useDetachVolume(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (vol: string) => storageApi.detachVolume(vmName, vol),
    onSuccess: () => {
      toast.success('Volume detached')
      qc.invalidateQueries({ queryKey: vmKeys.volumes(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useSnapshots(vmName: string) {
  return useQuery({
    queryKey: vmKeys.snapshots(vmName),
    queryFn: () => storageApi.listSnapshots(vmName),
    enabled: !!vmName,
  })
}

export function useCreateSnapshot(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateSnapshotRequest) => storageApi.createSnapshot(vmName, body),
    onSuccess: () => {
      toast.success('Snapshot created')
      qc.invalidateQueries({ queryKey: vmKeys.snapshots(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useDeleteSnapshot(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (snap: string) => storageApi.deleteSnapshot(vmName, snap),
    onSuccess: () => {
      toast.success('Snapshot deleted')
      qc.invalidateQueries({ queryKey: vmKeys.snapshots(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useRestoreSnapshot(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ snap, body }: { snap: string; body: RestoreSnapshotRequest }) =>
      storageApi.restoreSnapshot(vmName, snap, body),
    onSuccess: () => {
      toast.success('Snapshot restore initiated')
      qc.invalidateQueries({ queryKey: vmKeys.detail(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useAvailablePVs() {
  return useQuery({
    queryKey: storageKeys.availablePVs(),
    queryFn: storageApi.listAvailablePVs,
    staleTime: 10_000,
  })
}

export function useHotplugFromPV(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ volName, body }: { volName: string; body: HotplugFromPVRequest }) =>
      storageApi.hotplugFromPV(vmName, volName, body),
    onSuccess: () => {
      toast.success('Volume hotplugged from PV')
      qc.invalidateQueries({ queryKey: vmKeys.volumes(vmName) })
      qc.invalidateQueries({ queryKey: storageKeys.availablePVs() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useHotplugVolume(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ volName, body }: { volName: string; body: HotplugVolumeRequest }) =>
      storageApi.hotplugVolume(vmName, volName, body),
    onSuccess: () => {
      toast.success('Volume hotplugged')
      qc.invalidateQueries({ queryKey: vmKeys.volumes(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useUnplugVolume(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (volName: string) => storageApi.unplugVolume(vmName, volName),
    onSuccess: () => {
      toast.success('Volume unplugged')
      qc.invalidateQueries({ queryKey: vmKeys.volumes(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useCloneVM(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CloneVMRequest) => storageApi.cloneVM(vmName, body),
    onSuccess: (_, vars) => {
      toast.success(`VM cloned to "${vars.targetName}"`)
      qc.invalidateQueries({ queryKey: ['vms', 'list'] })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}
