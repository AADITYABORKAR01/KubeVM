import { useSSE } from './useSSE'

export function useVMEvents() {
  return useSSE({ path: '/events/vms' })
}
