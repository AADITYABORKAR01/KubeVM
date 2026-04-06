import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface VMStatusBadgeProps {
  status: string | undefined
  className?: string
}

const statusConfig: Record<string, { label: string; className: string }> = {
  Running:       { label: 'Running',      className: 'bg-green-100 text-green-800 border-green-200' },
  Stopped:       { label: 'Stopped',      className: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
  Paused:        { label: 'Paused',       className: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  Failed:        { label: 'Failed',       className: 'bg-red-100 text-red-800 border-red-200' },
  Provisioning:  { label: 'Provisioning', className: 'bg-blue-100 text-blue-800 border-blue-200' },
  Migrating:     { label: 'Migrating',    className: 'bg-purple-100 text-purple-800 border-purple-200' },
  Starting:      { label: 'Starting',     className: 'bg-blue-100 text-blue-800 border-blue-200' },
  Stopping:      { label: 'Stopping',     className: 'bg-orange-100 text-orange-800 border-orange-200' },
}

export function VMStatusBadge({ status, className }: VMStatusBadgeProps) {
  const s = status ?? 'Unknown'
  const config = statusConfig[s] ?? { label: s, className: 'bg-neutral-100 text-neutral-600 border-neutral-200' }
  return (
    <Badge
      variant="outline"
      className={cn('text-xs font-medium', config.className, className)}
    >
      {config.label}
    </Badge>
  )
}
