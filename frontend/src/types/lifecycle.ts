export interface InstanceType {
  metadata: {
    name: string
    namespace: string
    creationTimestamp?: string
  }
  spec?: {
    cpu?: { guest?: number }
    memory?: { guest?: string }
  }
}

export interface InstanceTypeList {
  items: InstanceType[]
}

export interface VMPool {
  metadata: {
    name: string
    namespace: string
    creationTimestamp?: string
  }
  spec?: {
    replicas?: number
    selector?: { matchLabels?: Record<string, string> }
  }
  status?: {
    replicas?: number
    readyReplicas?: number
  }
}

export interface VMPoolList {
  items: VMPool[]
}

export interface VMReplicaSet {
  metadata: {
    name: string
    namespace: string
    creationTimestamp?: string
  }
  spec?: {
    replicas?: number
    selector?: { matchLabels?: Record<string, string> }
  }
  status?: {
    replicas?: number
    readyReplicas?: number
  }
}

export interface VMReplicaSetList {
  items: VMReplicaSet[]
}
