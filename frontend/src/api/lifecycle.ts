import { apiClient } from './client'
import type { VirtualMachine } from '@/types/vm'
import type { InstanceTypeList, VMPoolList, VMReplicaSetList } from '@/types/lifecycle'

export const lifecycleApi = {
  start: (name: string) => apiClient.post(`/lifecycle/vms/${name}/start`),
  stop: (name: string) => apiClient.post(`/lifecycle/vms/${name}/stop`),
  restart: (name: string) => apiClient.post(`/lifecycle/vms/${name}/restart`),
  pause: (name: string) => apiClient.post(`/lifecycle/vms/${name}/pause`),
  resume: (name: string) => apiClient.post(`/lifecycle/vms/${name}/resume`),
  reset: (name: string) => apiClient.post(`/lifecycle/vms/${name}/reset`),

  getConsole: (name: string) =>
    apiClient.post<{ wsUrl: string }>(`/lifecycle/vms/${name}/console`).then((r) => r.data),

  getVNC: (name: string) =>
    apiClient.post<{ wsUrl: string }>(`/lifecycle/vms/${name}/vnc`).then((r) => r.data),

  injectSSHKey: (name: string, sshKeyId: string) =>
    apiClient.post(`/lifecycle/vms/${name}/ssh`, { sshKeyId }),

  getRunStrategy: (name: string) =>
    apiClient.get<{ strategy: string }>(`/lifecycle/vms/${name}/strategy`).then((r) => r.data),

  setRunStrategy: (name: string, strategy: string) =>
    apiClient.put(`/lifecycle/vms/${name}/strategy`, { strategy }),

  listInstanceTypes: () =>
    apiClient.get<InstanceTypeList>('/lifecycle/instancetypes').then((r) => r.data),

  listTemplates: () =>
    apiClient.get<{ items: VirtualMachine[] }>('/lifecycle/templates').then((r) => r.data),

  listPools: () =>
    apiClient.get<VMPoolList>('/lifecycle/pools').then((r) => r.data),

  listReplicaSets: () =>
    apiClient.get<VMReplicaSetList>('/lifecycle/replicasets').then((r) => r.data),

  scaleReplicaSet: (name: string, replicas: number) =>
    apiClient.put(`/lifecycle/replicasets/${name}/scale`, { replicas }),
}
