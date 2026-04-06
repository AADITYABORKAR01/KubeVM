import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { networkApi } from '@/api/network'
import { networkKeys } from '@/lib/queryClient'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'
import type { CreateDNSRecordRequest, CreateNetworkPolicyRequest, CreateServiceRequest } from '@/types/network'

export function useDNSRecords() {
  return useQuery({ queryKey: networkKeys.dns(), queryFn: networkApi.listDNS })
}

export function useCreateDNS() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateDNSRecordRequest) => networkApi.createDNS(body),
    onSuccess: () => {
      toast.success('DNS record created')
      qc.invalidateQueries({ queryKey: networkKeys.dns() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useDeleteDNS() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (record: string) => networkApi.deleteDNS(record),
    onSuccess: () => {
      toast.success('DNS record deleted')
      qc.invalidateQueries({ queryKey: networkKeys.dns() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useNetworkPolicies() {
  return useQuery({ queryKey: networkKeys.policies(), queryFn: networkApi.listPolicies })
}

export function useCreateNetworkPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateNetworkPolicyRequest) => networkApi.createPolicy(body),
    onSuccess: () => {
      toast.success('Network policy created')
      qc.invalidateQueries({ queryKey: networkKeys.policies() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useDeleteNetworkPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => networkApi.deletePolicy(name),
    onSuccess: () => {
      toast.success('Network policy deleted')
      qc.invalidateQueries({ queryKey: networkKeys.policies() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useServices() {
  return useQuery({ queryKey: networkKeys.services(), queryFn: networkApi.listServices })
}

export function useCreateService() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateServiceRequest) => networkApi.createService(body),
    onSuccess: () => {
      toast.success('Service created')
      qc.invalidateQueries({ queryKey: networkKeys.services() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useDeleteService() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => networkApi.deleteService(name),
    onSuccess: () => {
      toast.success('Service deleted')
      qc.invalidateQueries({ queryKey: networkKeys.services() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}
