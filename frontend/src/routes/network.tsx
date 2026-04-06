import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'

export const Route = createFileRoute('/network')({
  component: NetworkPage,
})

function NetworkPage() {
  return (
    <div>
      <TopBar title="Network" description="DNS, policies and services" />
      <p className="text-muted-foreground text-sm">Loading network…</p>
    </div>
  )
}
