import { apiClient } from './client'
import type {
  AttachVolumeRequest,
  HotplugVolumeRequest,
  CreateSnapshotRequest,
  RestoreSnapshotRequest,
  CloneVMRequest,
  DataVolume,
  ImportProgressResponse,
  CreateDataVolumeRequest,
  Snapshot,
} from '@/types/storage'
import type { VMVolume } from '@/types/vm'

export const storageApi = {
  listVolumes: (vmName: string) =>
    apiClient.get<VMVolume[]>(`/storage/vms/${vmName}/volumes`).then((r) => r.data),

  attachVolume: (vmName: string, body: AttachVolumeRequest) =>
    apiClient.post(`/storage/vms/${vmName}/volumes`, body),

  detachVolume: (vmName: string, vol: string) =>
    apiClient.delete(`/storage/vms/${vmName}/volumes/${vol}`),

  hotplugVolume: (vmName: string, volName: string, body: HotplugVolumeRequest) =>
    apiClient.post(`/storage/vms/${vmName}/volumes/${volName}/hotplug`, body),

  unplugVolume: (vmName: string, volName: string) =>
    apiClient.delete(`/storage/vms/${vmName}/volumes/${volName}/hotplug`),

  listSnapshots: (vmName: string) =>
    apiClient.get<Snapshot[]>(`/storage/vms/${vmName}/snapshots`).then((r) => r.data),

  createSnapshot: (vmName: string, body: CreateSnapshotRequest) =>
    apiClient.post(`/storage/vms/${vmName}/snapshots`, body),

  deleteSnapshot: (vmName: string, snap: string) =>
    apiClient.delete(`/storage/vms/${vmName}/snapshots/${snap}`),

  restoreSnapshot: (vmName: string, snap: string, body: RestoreSnapshotRequest) =>
    apiClient.post(`/storage/vms/${vmName}/snapshots/${snap}/restore`, body),

  cloneVM: (vmName: string, body: CloneVMRequest) =>
    apiClient.post(`/storage/vms/${vmName}/clone`, body),

  listDataVolumes: () =>
    apiClient.get<DataVolume[]>('/storage/cdi/datavolumes').then((r) => r.data),

  createDataVolume: (body: CreateDataVolumeRequest) =>
    apiClient.post('/storage/cdi/datavolumes', body),

  deleteDataVolume: (name: string) =>
    apiClient.delete(`/storage/cdi/datavolumes/${name}`),

  getImportProgress: (name: string) =>
    apiClient.get<ImportProgressResponse>(`/storage/cdi/datavolumes/${name}/progress`).then((r) => r.data),
}
