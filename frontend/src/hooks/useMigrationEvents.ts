import { useSSE } from './useSSE'

export function useMigrationEvents() {
  return useSSE({ path: '/events/migrations' })
}
