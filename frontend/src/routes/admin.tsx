import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'

export const Route = createFileRoute('/admin')({
  component: AdminPage,
})

function AdminPage() {
  return (
    <div>
      <TopBar title="Admin" description="Cluster administration" />
      <p className="text-muted-foreground text-sm">Loading admin…</p>
    </div>
  )
}
