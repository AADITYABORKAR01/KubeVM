import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'

export const Route = createFileRoute('/storage')({
  component: StoragePage,
})

function StoragePage() {
  return (
    <div>
      <TopBar title="Storage" description="CDI DataVolumes and imports" />
      <p className="text-muted-foreground text-sm">Loading storage…</p>
    </div>
  )
}
