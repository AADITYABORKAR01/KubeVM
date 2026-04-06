import { useSSE } from './useSSE'

export function useStorageEvents() {
  return useSSE({ path: '/events/storage' })
}
