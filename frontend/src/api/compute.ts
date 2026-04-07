import { apiClient } from './client'
import type { VirtualMachine, CreateVMRequest, VMCPUSpec, VMMemoryConfig, VMMigrationList, VMResourceRequirements, VMNodeAssignment } from '@/types/vm'

export const computeApi = {
  listNamespaces: () =>
    apiClient.get<string[]>('/compute/namespaces').then((r) => r.data),

  listVMs: () =>
    apiClient.get<VirtualMachine[]>('/compute/vms').then((r) => r.data),

  getVM: (name: string) =>
    apiClient.get<VirtualMachine>(`/compute/vms/${name}`).then((r) => r.data),

  createVM: (body: CreateVMRequest) =>
    apiClient.post<VirtualMachine>('/compute/vms', body).then((r) => r.data),

  deleteVM: (name: string) =>
    apiClient.delete(`/compute/vms/${name}`),

  getCPU: (name: string) =>
    apiClient.get<VMCPUSpec | null>(`/compute/vms/${name}/cpu`).then((r) => r.data),

  hotplugCPU: (name: string, sockets: number) =>
    apiClient.put(`/compute/vms/${name}/cpu/hotplug`, { sockets }),

  getMemory: (name: string) =>
    apiClient.get<VMMemoryConfig>(`/compute/vms/${name}/memory`).then((r) => r.data),

  hotplugMemory: (name: string, addMemoryMb: number) =>
    apiClient.put(`/compute/vms/${name}/memory/hotplug`, { addMemoryMb }),

  getMigration: (name: string) =>
    apiClient.get<VMMigrationList>(`/compute/vms/${name}/migration`).then((r) => r.data),

  startMigration: (name: string) =>
    apiClient.post(`/compute/vms/${name}/migration`),

  cancelMigration: (name: string) =>
    apiClient.delete(`/compute/vms/${name}/migration`),

  getResources: (name: string) =>
    apiClient.get<VMResourceRequirements>(`/compute/vms/${name}/resources`).then((r) => r.data),

  getNodeAssignment: (name: string) =>
    apiClient.get<VMNodeAssignment>(`/compute/vms/${name}/node`).then((r) => r.data),
}
