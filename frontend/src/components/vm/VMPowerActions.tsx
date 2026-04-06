import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Play, Square, RotateCcw, PauseCircle, PlayCircle } from 'lucide-react'
import { usePowerActions } from '@/hooks/queries/useVMLifecycle'
import type { VirtualMachine } from '@/types/vm'
import { getVMStatus } from '@/types/vm'

interface VMPowerActionsProps {
  vm: VirtualMachine
  compact?: boolean
}

export function VMPowerActions({ vm, compact = false }: VMPowerActionsProps) {
  const { start, stop, restart, pause, resume } = usePowerActions()
  const status = getVMStatus(vm)
  const name = vm.metadata.name

  const isRunning = status === 'Running'
  const isStopped = status === 'Stopped'
  const isPaused  = status === 'Paused'

  const size = compact ? 'icon' : 'sm'

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex items-center gap-1">
        {(isStopped || isPaused) && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost" size={size}
                onClick={(e) => { e.stopPropagation(); start.mutate(name) }}
                disabled={start.isPending}
                className="h-7 w-7 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
              >
                <Play className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Start</TooltipContent>
          </Tooltip>
        )}

        {isRunning && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost" size={size}
                onClick={(e) => { e.stopPropagation(); pause.mutate(name) }}
                disabled={pause.isPending}
                className="h-7 w-7 p-0 text-yellow-600 hover:text-yellow-700 hover:bg-yellow-50"
              >
                <PauseCircle className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Pause</TooltipContent>
          </Tooltip>
        )}

        {isPaused && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost" size={size}
                onClick={(e) => { e.stopPropagation(); resume.mutate(name) }}
                disabled={resume.isPending}
                className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
              >
                <PlayCircle className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Resume</TooltipContent>
          </Tooltip>
        )}

        {(isRunning || isPaused) && (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost" size={size}
                  onClick={(e) => { e.stopPropagation(); restart.mutate(name) }}
                  disabled={restart.isPending}
                  className="h-7 w-7 p-0 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Restart</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost" size={size}
                  onClick={(e) => { e.stopPropagation(); stop.mutate(name) }}
                  disabled={stop.isPending}
                  className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Square className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Stop</TooltipContent>
            </Tooltip>
          </>
        )}
      </div>
    </TooltipProvider>
  )
}
