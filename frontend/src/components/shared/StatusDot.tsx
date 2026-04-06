import { cn } from '@/lib/utils'

interface StatusDotProps {
  state: 'connecting' | 'connected' | 'error' | 'closed' | string
  className?: string
}

const dotColors: Record<string, string> = {
  connected:  'bg-green-500',
  connecting: 'bg-yellow-400 animate-pulse',
  error:      'bg-red-500',
  closed:     'bg-neutral-400',
}

export function StatusDot({ state, className }: StatusDotProps) {
  return (
    <span
      className={cn(
        'inline-block h-2 w-2 rounded-full',
        dotColors[state] ?? 'bg-neutral-400',
        className
      )}
      title={state}
    />
  )
}
