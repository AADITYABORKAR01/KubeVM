export interface NetworkInterface {
  name: string
  macAddress?: string
  interfaceName?: string
  ipAddresses?: string[]
  model?: string
}

export interface AddInterfaceRequest {
  name: string
  type?: 'masquerade' | 'bridge' | 'sriov' | 'slirp'
  network?: string
  macAddress?: string
  model?: string
}

export interface UpdateInterfaceRequest {
  macAddress?: string
  model?: string
}

export interface HotplugInterfaceRequest {
  name: string
  network: string
}

export interface DNSRecord {
  vmName: string
  hostname: string
  ip: string
}

export interface CreateDNSRecordRequest {
  hostname: string
  vmName: string
  ip: string
}

export interface NetworkPolicy {
  metadata: { name: string; namespace: string }
  spec?: {
    podSelector?: unknown
    ingress?: unknown[]
    egress?: unknown[]
  }
}

export interface CreateNetworkPolicyRequest {
  name: string
  podSelector?: Record<string, unknown>
  ingress?: unknown[]
  egress?: unknown[]
}

export interface ServicePort {
  port: number
  targetPort: number
  protocol?: string
  name?: string
  nodePort?: number
}

export interface K8sService {
  metadata: { name: string; namespace: string }
  spec?: {
    type?: string
    selector?: Record<string, string>
    ports?: ServicePort[]
    clusterIP?: string
  }
}

export interface CreateServiceRequest {
  name: string
  vmName: string
  type?: 'ClusterIP' | 'NodePort' | 'LoadBalancer'
  ports: ServicePort[]
}
