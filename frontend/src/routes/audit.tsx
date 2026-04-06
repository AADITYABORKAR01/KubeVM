import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'

export const Route = createFileRoute('/audit')({
  component: AuditPage,
})

function AuditPage() {
  return (
    <div>
      <TopBar title="Audit Log" description="All API operations" />
      <p className="text-muted-foreground text-sm">Loading audit log…</p>
    </div>
  )
}
