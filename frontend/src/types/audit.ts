export interface AuditEntry {
  id: string
  vmName: string
  action: string
  payload: string
  status: 'success' | 'error' | string
  createdAt: string
}

export interface AuditFilters {
  vm_name?: string
  action?: string
  status?: string
  limit?: number
  offset?: number
}
