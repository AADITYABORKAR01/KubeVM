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
  maxSockets?: number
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
  devices?: {
    interfaces?: VMTemplateInterface[]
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

export interface VMTemplateInterface {
  name: string
  model?: string
  macAddress?: string
  masquerade?: Record<string, unknown>
  bridge?: Record<string, unknown>
  sriov?: Record<string, unknown>
  slirp?: Record<string, unknown>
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
  vmUsername: string
  vmPassword: string
  labels?: Record<string, string>
  annotations?: Record<string, string>
}

export type VMPowerAction = 'start' | 'stop' | 'restart' | 'pause' | 'resume' | 'reset'

export interface VMMemoryConfig {
  memory: Record<string, string> | null
  hugepages: {
    guest?: string
    maxGuest?: string
    hugepages?: { pageSize: string }
  } | null
}

export interface VMMigration {
  metadata: {
    name: string
    namespace: string
    creationTimestamp?: string
  }
  spec?: { vmiName?: string }
  status?: {
    phase?: string
    phaseTransitionTimestamps?: Array<{
      phase: string
      phaseTransitionTimestamp: string
    }>
    migrationState?: {
      sourcePod?: string
      targetPod?: string
      targetNode?: string
      sourceNode?: string
      startTimestamp?: string
      endTimestamp?: string
      failed?: boolean
      completed?: boolean
    }
  }
}

export interface VMMigrationList {
  items: VMMigration[]
}

export interface VMAffinityMatchExpression {
  key: string
  operator: string
  values?: string[]
}

export interface VMNodeSelectorTerm {
  matchExpressions?: VMAffinityMatchExpression[]
  matchFields?: VMAffinityMatchExpression[]
}

export interface VMNodeAffinity {
  requiredDuringSchedulingIgnoredDuringExecution?: {
    nodeSelectorTerms: VMNodeSelectorTerm[]
  }
  preferredDuringSchedulingIgnoredDuringExecution?: Array<{
    weight: number
    preference: VMNodeSelectorTerm
  }>
}

export interface VMAffinity {
  nodeAffinity?: VMNodeAffinity
  podAffinity?: Record<string, unknown>
  podAntiAffinity?: Record<string, unknown>
}

export interface VMNodeAssignment {
  nodeSelector: Record<string, string> | null
  affinity: VMAffinity | null
  nodeName: string
}

export interface VirtualMachineInstance {
  metadata: {
    name: string
    namespace: string
    creationTimestamp?: string
    labels?: Record<string, string>
    annotations?: Record<string, string>
  }
  spec?: VMTemplateSpec
  status?: {
    phase?: string
    nodeName?: string
    conditions?: VMCondition[]
    interfaces?: Array<{
      name?: string
      ipAddress?: string
      ipAddresses?: string[]
      mac?: string
    }>
  }
}

export function getVMStatus(vm: VirtualMachine): string {
  return vm.status?.printableStatus ?? vm.status?.phase ?? (vm.spec.running ? 'Running' : 'Stopped')
}
