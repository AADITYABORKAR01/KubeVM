import { useQuery } from '@tanstack/react-query'
import { auditApi } from '@/api/audit'
import { auditKeys } from '@/lib/queryClient'
import type { AuditFilters } from '@/types/audit'

export function useAuditLog(filters: AuditFilters = {}) {
  return useQuery({
    queryKey: auditKeys.list(filters),
    queryFn: () => auditApi.list(filters),
    staleTime: 10_000,
  })
}
