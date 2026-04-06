export type SSEEventType =
  | 'vm.created'
  | 'vm.updated'
  | 'vm.deleted'
  | 'migration.started'
  | 'migration.completed'
  | 'migration.failed'
  | 'storage.volume.attached'
  | 'storage.snapshot.created'
  | 'storage.snapshot.deleted'
  | string

export interface RawSSEPayload {
  type: SSEEventType
  vmName: string
  data: unknown
}

export interface SSEEvent {
  id: string
  type: SSEEventType
  vmName: string
  data: unknown
  receivedAt: Date
}

export type SSEConnectionState = 'connecting' | 'connected' | 'error' | 'closed'
