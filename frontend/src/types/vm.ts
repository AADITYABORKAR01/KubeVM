export interface VMCondition {
  type: string
  status: 'True' | 'False' | 'Unknown'
  lastTransitionTime?: string
  reason?: string
  message?: string
}

export interface VMCPUSpec {
  cores?: number
  sockets?: number
  threads?: number
  dedicatedCpuPlacement?: boolean
}

export interface VMResourceRequirements {
  requests?: Record<string, string>
  limits?: Record<string, string>
}

export interface VMDomainSpec {
  cpu?: VMCPUSpec
  resources?: VMResourceRequirements
  memory?: {
    guest?: string
    maxGuest?: string
    hugepages?: { pageSize: string }
  }
}

export interface VMTemplateSpec {
  domain?: VMDomainSpec
  volumes?: VMVolume[]
  networks?: VMNetwork[]
  nodeSelector?: Record<string, string>
}

export interface VMSpec {
  running?: boolean
  runStrategy?: 'Always' | 'RerunOnFailure' | 'Manual' | 'Halted' | 'Once'
  template?: {
    metadata?: { labels?: Record<string, string> }
    spec?: VMTemplateSpec
  }
}

export interface VMStatus {
  phase?: string
  printableStatus?: string
  conditions?: VMCondition[]
  ready?: boolean
}

export interface VirtualMachine {
  apiVersion?: string
  kind?: string
  metadata: {
    name: string
    namespace: string
    creationTimestamp?: string
    labels?: Record<string, string>
    annotations?: Record<string, string>
    resourceVersion?: string
  }
  spec: VMSpec
  status?: VMStatus
}

export interface VMVolume {
  name: string
  dataVolume?: { name: string }
  persistentVolumeClaim?: { claimName: string }
  containerDisk?: { image: string }
  cloudInitNoCloud?: { userDataSecretRef?: { name: string } }
}

export interface VMNetwork {
  name: string
  pod?: Record<string, unknown>
  multus?: { networkName: string }
}

export interface CreateVMRequest {
  name: string
  namespace?: string
  distro: string
  version?: string
  cpuCores: number
  memoryMb: number
  diskGb: number
  sshKeyId?: string
  labels?: Record<string, string>
  annotations?: Record<string, string>
}

export type VMPowerAction = 'start' | 'stop' | 'restart' | 'pause' | 'resume' | 'reset'

export function getVMStatus(vm: VirtualMachine): string {
  return vm.status?.printableStatus ?? vm.status?.phase ?? (vm.spec.running ? 'Running' : 'Stopped')
}
