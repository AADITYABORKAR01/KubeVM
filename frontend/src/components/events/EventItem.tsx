import { formatDate } from '@/lib/formatters'
import { Badge } from '@/components/ui/badge'
import type { SSEEvent } from '@/types/events'
import { cn } from '@/lib/utils'

const eventColors: Record<string, string> = {
  'vm.created':   'bg-green-100 text-green-800',
  'vm.updated':   'bg-blue-100 text-blue-800',
  'vm.deleted':   'bg-red-100 text-red-800',
  'migration.started':   'bg-purple-100 text-purple-800',
  'migration.completed': 'bg-purple-100 text-purple-800',
  'migration.failed':    'bg-red-100 text-red-800',
  'storage.volume.attached':   'bg-yellow-100 text-yellow-800',
  'storage.snapshot.created':  'bg-teal-100 text-teal-800',
  'storage.snapshot.deleted':  'bg-orange-100 text-orange-800',
}

interface EventItemProps {
  event: SSEEvent
}

export function EventItem({ event }: EventItemProps) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-border last:border-0">
      <Badge
        variant="secondary"
        className={cn('text-xs shrink-0 font-mono', eventColors[event.type] ?? 'bg-neutral-100 text-neutral-700')}
      >
        {event.type}
      </Badge>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{event.vmName || '—'}</p>
      </div>
      <p className="text-xs text-muted-foreground shrink-0 tabular-nums">
        {formatDate(event.receivedAt.toISOString())}
      </p>
    </div>
  )
}
