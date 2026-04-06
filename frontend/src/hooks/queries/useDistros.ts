import { useQuery } from '@tanstack/react-query'
import { catalogApi } from '@/api/catalog'
import { catalogKeys } from '@/lib/queryClient'

export function useDistros() {
  return useQuery({
    queryKey: catalogKeys.all(),
    queryFn: catalogApi.listDistros,
    staleTime: 10 * 60 * 1000, // distros rarely change
  })
}
