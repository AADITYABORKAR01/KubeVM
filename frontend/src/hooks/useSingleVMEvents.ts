import { useSSE } from './useSSE'

export function useSingleVMEvents(vmName: string) {
  return useSSE({ path: `/events/vms/${vmName}`, vmName })
}
