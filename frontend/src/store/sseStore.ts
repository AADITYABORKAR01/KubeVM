import { create } from 'zustand'
import type { SSEEvent, SSEConnectionState } from '@/types/events'
import { queryClient, vmKeys, storageKeys } from '@/lib/queryClient'

const GLOBAL_MAX = 200
const VM_MAX = 50

interface SSEStore {
  globalEvents: SSEEvent[]
  vmEvents: Record<string, SSEEvent[]>
  connectionState: Record<string, SSEConnectionState>

  pushEvent: (event: Omit<SSEEvent, 'id' | 'receivedAt'>) => void
  pushVMEvent: (vmName: string, event: Omit<SSEEvent, 'id' | 'receivedAt'>) => void
  setConnectionState: (key: string, state: SSEConnectionState) => void
  clearVMEvents: (vmName: string) => void
}

let _seq = 0
function nextId() { return `sse-${++_seq}` }

export const useSSEStore = create<SSEStore>((set) => ({
  globalEvents: [],
  vmEvents: {},
  connectionState: {},

  pushEvent: (event) => {
    const full: SSEEvent = { ...event, id: nextId(), receivedAt: new Date() }

    // Invalidate relevant TanStack Query keys
    if (event.type === 'vm.created' || event.type === 'vm.deleted') {
      queryClient.invalidateQueries({ queryKey: vmKeys.list() })
    }
    if (event.type === 'vm.updated' && event.vmName) {
      queryClient.invalidateQueries({ queryKey: vmKeys.detail(event.vmName) })
    }
    if (event.type.startsWith('storage.')) {
      queryClient.invalidateQueries({ queryKey: storageKeys.dataVolumes() })
      if (event.vmName) {
        queryClient.invalidateQueries({ queryKey: vmKeys.volumes(event.vmName) })
        queryClient.invalidateQueries({ queryKey: vmKeys.snapshots(event.vmName) })
      }
    }

    set((s) => ({
      globalEvents: [full, ...s.globalEvents].slice(0, GLOBAL_MAX),
    }))
  },

  pushVMEvent: (vmName, event) => {
    const full: SSEEvent = { ...event, id: nextId(), receivedAt: new Date() }
    set((s) => ({
      vmEvents: {
        ...s.vmEvents,
        [vmName]: [full, ...(s.vmEvents[vmName] ?? [])].slice(0, VM_MAX),
      },
    }))
  },

  setConnectionState: (key, state) =>
    set((s) => ({ connectionState: { ...s.connectionState, [key]: state } })),

  clearVMEvents: (vmName) =>
    set((s) => {
      const next = { ...s.vmEvents }
      delete next[vmName]
      return { vmEvents: next }
    }),
}))
