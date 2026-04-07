import { apiClient } from './client'
import type {
  AddInterfaceRequest,
  UpdateInterfaceRequest,
  CreateDNSRecordRequest,
  DNSRecord,
  CreateNetworkPolicyRequest,
  NetworkInterface,
  NetworkPolicy,
  CreateServiceRequest,
  K8sService,
} from '@/types/network'

export const networkApi = {
  listInterfaces: (vmName: string) =>
    apiClient.get<NetworkInterface[]>(`/network/vms/${vmName}/interfaces`).then((r) => r.data),

  addInterface: (vmName: string, body: AddInterfaceRequest) =>
    apiClient.post(`/network/vms/${vmName}/interfaces`, body),

  removeInterface: (vmName: string, iface: string) =>
    apiClient.delete(`/network/vms/${vmName}/interfaces/${iface}`),

  updateInterface: (vmName: string, iface: string, body: UpdateInterfaceRequest) =>
    apiClient.put(`/network/vms/${vmName}/interfaces/${iface}`, body),

  hotplugInterface: (vmName: string, iface: string) =>
    apiClient.post(`/network/vms/${vmName}/interfaces/${iface}/hotplug`),

  unplugInterface: (vmName: string, iface: string) =>
    apiClient.delete(`/network/vms/${vmName}/interfaces/${iface}/hotplug`),

  listDNS: () =>
    apiClient.get<DNSRecord[]>('/network/dns').then((r) => r.data),

  createDNS: (body: CreateDNSRecordRequest) =>
    apiClient.post('/network/dns', body),

  deleteDNS: (record: string) =>
    apiClient.delete(`/network/dns/${record}`),

  listPolicies: () =>
    apiClient.get<NetworkPolicy[]>('/network/policies').then((r) => r.data),

  createPolicy: (body: CreateNetworkPolicyRequest) =>
    apiClient.post('/network/policies', body),

  deletePolicy: (name: string) =>
    apiClient.delete(`/network/policies/${name}`),

  listServices: () =>
    apiClient.get<K8sService[]>('/network/services').then((r) => r.data),

  getService: (name: string) =>
    apiClient.get<K8sService>(`/network/services/${name}`).then((r) => r.data),

  createService: (body: CreateServiceRequest) =>
    apiClient.post('/network/services', body),

  deleteService: (name: string) =>
    apiClient.delete(`/network/services/${name}`),
}
