import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '@/api/admin'
import { adminKeys } from '@/lib/queryClient'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'
import type { SetFeatureGateRequest, CreateMigrationPolicyRequest, KSMConfig } from '@/types/admin'

export function useHealth() {
  return useQuery({
    queryKey: adminKeys.health(),
    queryFn: adminApi.getHealth,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

export function useComponents() {
  return useQuery({
    queryKey: adminKeys.components(),
    queryFn: adminApi.getComponents,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

export function useProbes() {
  return useQuery({
    queryKey: adminKeys.probes(),
    queryFn: adminApi.getProbes,
    staleTime: 30_000,
  })
}

export function useNodes() {
  return useQuery({
    queryKey: adminKeys.nodes(),
    queryFn: adminApi.listNodes,
    staleTime: 60_000,
  })
}

export function useSetNodeMaintenance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ name, enable }: { name: string; enable: boolean }) =>
      enable ? adminApi.setNodeMaintenance(name) : adminApi.clearNodeMaintenance(name),
    onSuccess: () => {
      toast.success('Node maintenance updated')
      qc.invalidateQueries({ queryKey: adminKeys.nodes() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useFeatureGates() {
  return useQuery({
    queryKey: adminKeys.featureGates(),
    queryFn: adminApi.listFeatureGates,
    staleTime: 5 * 60 * 1000,
  })
}

export function useSetFeatureGate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ gate, body }: { gate: string; body: SetFeatureGateRequest }) =>
      adminApi.setFeatureGate(gate, body),
    onSuccess: () => {
      toast.success('Feature gate updated')
      qc.invalidateQueries({ queryKey: adminKeys.featureGates() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useKSM() {
  return useQuery({
    queryKey: adminKeys.ksm(),
    queryFn: adminApi.getKSM,
    staleTime: 60_000,
  })
}

export function useUpdateKSM() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: KSMConfig) => adminApi.updateKSM(body),
    onSuccess: () => {
      toast.success('KSM config updated')
      qc.invalidateQueries({ queryKey: adminKeys.ksm() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useMigrationPolicies() {
  return useQuery({
    queryKey: adminKeys.migrationPolicies(),
    queryFn: adminApi.listMigrationPolicies,
    staleTime: 60_000,
  })
}

export function useCreateMigrationPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateMigrationPolicyRequest) => adminApi.createMigrationPolicy(body),
    onSuccess: () => {
      toast.success('Migration policy created')
      qc.invalidateQueries({ queryKey: adminKeys.migrationPolicies() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useDeleteMigrationPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => adminApi.deleteMigrationPolicy(name),
    onSuccess: () => {
      toast.success('Migration policy deleted')
      qc.invalidateQueries({ queryKey: adminKeys.migrationPolicies() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}
