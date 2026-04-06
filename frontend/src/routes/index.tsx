import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'

export const Route = createFileRoute('/')({
  component: Dashboard,
})

function Dashboard() {
  return (
    <div>
      <TopBar title="Dashboard" description="Overview of your KubeVirt cluster" />
      <p className="text-muted-foreground text-sm">Loading dashboard…</p>
    </div>
  )
}
