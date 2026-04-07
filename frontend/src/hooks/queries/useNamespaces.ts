import { useQuery } from '@tanstack/react-query'
import { computeApi } from '@/api/compute'

export function useNamespaces() {
  return useQuery({
    queryKey: ['compute', 'namespaces'],
    queryFn: computeApi.listNamespaces,
    staleTime: 60_000,
  })
}
