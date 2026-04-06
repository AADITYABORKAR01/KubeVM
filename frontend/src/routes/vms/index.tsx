import { createFileRoute, Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { TopBar } from '@/components/layout/TopBar'
import { VMTable } from '@/components/vm/VMTable'
import { useVMs } from '@/hooks/queries/useVMs'
import { Plus } from 'lucide-react'

export const Route = createFileRoute('/vms/')({
  component: VMListPage,
})

function VMListPage() {
  const { data: vms, isLoading } = useVMs()

  return (
    <div>
      <TopBar
        title="Virtual Machines"
        description={`${vms?.length ?? 0} VM${vms?.length !== 1 ? 's' : ''}`}
        actions={
          <Button asChild size="sm">
            <Link to="/vms/create">
              <Plus className="h-4 w-4 mr-1" />
              Create VM
            </Link>
          </Button>
        }
      />
      <VMTable vms={vms} isLoading={isLoading} />
    </div>
  )
}
