import { useMutation, useQueryClient } from '@tanstack/react-query'
import { lifecycleApi } from '@/api/lifecycle'
import { vmKeys } from '@/lib/queryClient'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'

function usePowerMutation(action: string, fn: (name: string) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (_, name) => {
      toast.success(`VM "${name}" ${action}`)
      qc.invalidateQueries({ queryKey: vmKeys.list() })
      qc.invalidateQueries({ queryKey: vmKeys.detail(name) })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useStartVM()   { return usePowerMutation('started',  lifecycleApi.start) }
export function useStopVM()    { return usePowerMutation('stopped',  lifecycleApi.stop) }
export function useRestartVM() { return usePowerMutation('restarted', lifecycleApi.restart) }
export function usePauseVM()   { return usePowerMutation('paused',   lifecycleApi.pause) }
export function useResumeVM()  { return usePowerMutation('resumed',  lifecycleApi.resume) }
export function useResetVM()   { return usePowerMutation('reset',    lifecycleApi.reset) }

export function usePowerActions() {
  const start   = useStartVM()
  const stop    = useStopVM()
  const restart = useRestartVM()
  const pause   = usePauseVM()
  const resume  = useResumeVM()
  const reset   = useResetVM()
  return { start, stop, restart, pause, resume, reset }
}
