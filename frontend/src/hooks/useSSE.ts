import { useEffect, useRef } from 'react'
import type { RawSSEPayload } from '@/types/events'
import { useSSEStore } from '@/store/sseStore'

const BASE = (import.meta.env.VITE_API_BASE_URL ?? '') + '/api/v1'

interface UseSSEOptions {
  path: string           // e.g. '/events/vms'
  vmName?: string        // if set, also push to vmEvents[vmName]
  enabled?: boolean
}

export function useSSE({ path, vmName, enabled = true }: UseSSEOptions) {
  const pushEvent = useSSEStore((s) => s.pushEvent)
  const pushVMEvent = useSSEStore((s) => s.pushVMEvent)
  const setConnectionState = useSSEStore((s) => s.setConnectionState)
  const esRef = useRef<EventSource | null>(null)
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryDelay = useRef(1000)

  useEffect(() => {
    if (!enabled) return

    const url = BASE + path

    function connect() {
      setConnectionState(path, 'connecting')
      const es = new EventSource(url)
      esRef.current = es

      es.onopen = () => {
        setConnectionState(path, 'connected')
        retryDelay.current = 1000
      }

      es.onmessage = (e: MessageEvent) => {
        try {
          const payload: RawSSEPayload = JSON.parse(e.data)
          pushEvent({ type: payload.type, vmName: payload.vmName, data: payload.data })
          if (vmName) {
            pushVMEvent(vmName, { type: payload.type, vmName: payload.vmName, data: payload.data })
          }
        } catch {
          // ignore parse errors
        }
      }

      es.onerror = () => {
        setConnectionState(path, 'error')
        es.close()
        retryRef.current = setTimeout(() => {
          retryDelay.current = Math.min(retryDelay.current * 2, 30_000)
          connect()
        }, retryDelay.current)
      }
    }

    connect()

    return () => {
      esRef.current?.close()
      esRef.current = null
      if (retryRef.current) clearTimeout(retryRef.current)
      setConnectionState(path, 'closed')
    }
  }, [path, vmName, enabled])

  return {
    connectionState: useSSEStore((s) => s.connectionState[path] ?? 'closed'),
  }
}
