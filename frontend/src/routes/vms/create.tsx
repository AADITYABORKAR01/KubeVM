import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'

export const Route = createFileRoute('/vms/create')({
  component: CreateVM,
})

function CreateVM() {
  return (
    <div>
      <TopBar title="Create Virtual Machine" />
      <p className="text-muted-foreground text-sm">Loading wizard…</p>
    </div>
  )
}
