export interface HotplugVolumeRequest {
  claimName: string
  sourceType?: 'dataVolume' | 'persistentVolumeClaim'
  bus?: 'virtio' | 'scsi' | 'sata'
}

export interface AttachVolumeRequest {
  name: string
  type: 'dataVolume' | 'persistentVolumeClaim' | 'containerDisk'
  claimName: string
  readOnly?: boolean
  bus?: 'virtio' | 'scsi' | 'sata'
  serial?: string
}

export interface CreateSnapshotRequest {
  name?: string
}

export interface RestoreSnapshotRequest {
  restoreName?: string
}

export interface CloneVMRequest {
  targetName: string
  targetNamespace?: string
}

export interface SetVolumeStrategyRequest {
  strategy: string
}

export interface DataVolume {
  metadata: {
    name: string
    namespace: string
    creationTimestamp?: string
  }
  spec?: {
    storage?: { resources?: { requests?: { storage?: string } } }
    source?: { http?: { url: string }; registry?: { url: string }; blank?: Record<string, unknown> }
  }
  status?: {
    phase?: string
    progress?: string
  }
}

export interface ImportProgressResponse {
  name: string
  phase: string
  progress: string
}

export interface CreateDataVolumeRequest {
  name: string
  storageClass?: string
  sizeGi: number
  sourceType: 'http' | 'registry' | 'pvc' | 'blank'
  sourceUrl?: string
}

export interface StorageClassInfo {
  name: string
  provisioner: string
  isDefault: boolean
}

export interface AvailablePV {
  name: string
  capacity: string
  accessModes: string[]
  storageClass: string
}

export interface HotplugFromPVRequest {
  pvName: string
  bus?: 'virtio' | 'scsi' | 'sata'
}

export interface HotplugFromPVResponse {
  pvcName: string
  pvName: string
  volName: string
}

export interface Snapshot {
  metadata: {
    name: string
    creationTimestamp?: string
  }
  status?: {
    readyToUse?: boolean
    phase?: string
  }
}
