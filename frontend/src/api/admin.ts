import { apiClient } from './client'
import type {
  HealthResponse,
  ComponentStatus,
  ProbeStatus,
  FeatureGateStatus,
  SetFeatureGateRequest,
  NodeInfo,
  KSMConfig,
  MigrationPolicy,
  CreateMigrationPolicyRequest,
} from '@/types/admin'
import type { VirtualMachineInstance } from '@/types/vm'

export const adminApi = {
  getHealth: () =>
    apiClient.get<HealthResponse>('/admin/health').then((r) => r.data),

  getComponents: () =>
    apiClient.get<ComponentStatus[]>('/admin/monitoring/components').then((r) => r.data),

  getProbes: () =>
    apiClient.get<ProbeStatus>('/admin/monitoring/probes').then((r) => r.data),

  listNodes: () =>
    apiClient.get<NodeInfo[]>('/admin/nodes').then((r) => r.data),

  setNodeMaintenance: (name: string) =>
    apiClient.put(`/admin/nodes/${name}/maintenance`),

  clearNodeMaintenance: (name: string) =>
    apiClient.delete(`/admin/nodes/${name}/maintenance`),

  listVMsOnNode: (name: string) =>
    apiClient.get<VirtualMachineInstance[]>(`/admin/nodes/${name}/vms`).then((r) => r.data),

  listFeatureGates: () =>
    apiClient.get<FeatureGateStatus[]>('/admin/featuregates').then((r) => r.data),

  setFeatureGate: (gate: string, body: SetFeatureGateRequest) =>
    apiClient.put(`/admin/featuregates/${gate}`, body),

  getKSM: () =>
    apiClient.get<KSMConfig>('/admin/ksm').then((r) => r.data),

  updateKSM: (body: KSMConfig) =>
    apiClient.put('/admin/ksm', body),

  listMigrationPolicies: () =>
    apiClient.get<MigrationPolicy[]>('/admin/migration-policies').then((r) => r.data),

  createMigrationPolicy: (body: CreateMigrationPolicyRequest) =>
    apiClient.post('/admin/migration-policies', body),

  deleteMigrationPolicy: (name: string) =>
    apiClient.delete(`/admin/migration-policies/${name}`),
}
