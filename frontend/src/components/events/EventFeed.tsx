import { ScrollArea } from '@/components/ui/scroll-area'
import { EventItem } from './EventItem'
import { StatusDot } from '@/components/shared/StatusDot'
import type { SSEEvent, SSEConnectionState } from '@/types/events'

interface EventFeedProps {
  events: SSEEvent[]
  connectionState?: SSEConnectionState
  maxHeight?: string
}

export function EventFeed({ events, connectionState, maxHeight = '400px' }: EventFeedProps) {
  return (
    <div>
      {connectionState && (
        <div className="flex items-center gap-2 mb-3">
          <StatusDot state={connectionState} />
          <span className="text-xs text-muted-foreground capitalize">{connectionState}</span>
        </div>
      )}
      <ScrollArea style={{ maxHeight }}>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">No events yet</p>
        ) : (
          <div>
            {events.map((e) => (
              <EventItem key={e.id} event={e} />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
