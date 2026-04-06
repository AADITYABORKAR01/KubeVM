export interface HealthResponse {
  status: 'ok' | 'degraded' | string
  kubernetes: string
  kubevirt: string
  rqlite: string
  version: string
}

export interface ComponentStatus {
  name: string
  phase: string
}

export interface ProbeStatus {
  readiness: string
  liveness: string
}

export interface FeatureGateStatus {
  name: string
  enabled: boolean
}

export interface SetFeatureGateRequest {
  enabled: boolean
}

export interface NodeInfo {
  name: string
  status?: string
  labels?: Record<string, string>
  addresses?: Array<{ type: string; address: string }>
}

export interface KSMConfig {
  nodeLabelSelector?: Record<string, string>
}

export interface MigrationPolicy {
  metadata: { name: string }
  spec?: {
    completionTimeoutPerGiB?: number
    bandwidthPerMigration?: string
    allowAutoConverge?: boolean
    allowPostCopy?: boolean
  }
}

export interface CreateMigrationPolicyRequest {
  name: string
  completionTimeoutPerGiB?: number
  bandwidthPerMigration?: string
  allowAutoConverge?: boolean
  allowPostCopy?: boolean
}
