import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { networkApi } from '@/api/network'
import { vmKeys } from '@/lib/queryClient'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'
import type { AddInterfaceRequest, UpdateInterfaceRequest } from '@/types/network'

export function useInterfaces(vmName: string) {
  return useQuery({
    queryKey: vmKeys.interfaces(vmName),
    queryFn: () => networkApi.listInterfaces(vmName),
    enabled: !!vmName,
  })
}

export function useAddInterface(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: AddInterfaceRequest) => networkApi.addInterface(vmName, body),
    onSuccess: () => {
      toast.success('Interface added')
      qc.invalidateQueries({ queryKey: vmKeys.interfaces(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useUpdateInterface(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ iface, body }: { iface: string; body: UpdateInterfaceRequest }) =>
      networkApi.updateInterface(vmName, iface, body),
    onSuccess: () => {
      toast.success('Interface updated')
      qc.invalidateQueries({ queryKey: vmKeys.interfaces(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useRemoveInterface(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (iface: string) => networkApi.removeInterface(vmName, iface),
    onSuccess: () => {
      toast.success('Interface removed')
      qc.invalidateQueries({ queryKey: vmKeys.interfaces(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useHotplugInterface(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (iface: string) => networkApi.hotplugInterface(vmName, iface),
    onSuccess: () => {
      toast.success('Interface hotplugged')
      qc.invalidateQueries({ queryKey: vmKeys.interfaces(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useUnplugInterface(vmName: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (iface: string) => networkApi.unplugInterface(vmName, iface),
    onSuccess: () => {
      toast.success('Interface unplugged')
      qc.invalidateQueries({ queryKey: vmKeys.interfaces(vmName) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useSSHService(vmName: string) {
  return useQuery({
    queryKey: ['network', 'services', vmName + '-ssh'],
    queryFn: () => networkApi.getService(vmName + '-ssh'),
    enabled: !!vmName,
    retry: false,
  })
}
