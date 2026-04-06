import { apiClient } from './client'
import type { AuditEntry, AuditFilters } from '@/types/audit'

export const auditApi = {
  list: (filters: AuditFilters = {}) =>
    apiClient
      .get<AuditEntry[]>('/audit', { params: filters })
      .then((r) => r.data),
}
