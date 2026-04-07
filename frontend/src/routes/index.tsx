import { createFileRoute, Link } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { VMStatusBadge } from '@/components/shared/VMStatusBadge'
import { EventFeed } from '@/components/events/EventFeed'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import { useVMs } from '@/hooks/queries/useVMs'
import { useHealth, useNodes } from '@/hooks/queries/useAdmin'
import { useDataVolumes } from '@/hooks/queries/useStorage'
import { useSSEStore } from '@/store/sseStore'
import { getVMStatus } from '@/types/vm'
import { getErrorMessage } from '@/api/client'
import { formatAge } from '@/lib/formatters'
import {
  Server, HardDrive, Activity, CheckCircle2, AlertCircle, XCircle,
  Plus, ArrowRight,
} from 'lucide-react'

export const Route = createFileRoute('/')({
  component: Dashboard,
})

// ── Stat card ────────────────────────────────────────────────────────
function StatCard({
  icon,
  label,
  value,
  sub,
  loading,
  to,
}: {
  icon: React.ReactNode
  label: string
  value: string | number
  sub?: string
  loading?: boolean
  to?: string
}) {
  const content = (
    <Card className={to ? 'hover:bg-muted/40 transition-colors cursor-pointer' : ''}>
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start justify-between">
          <div className="text-muted-foreground">{icon}</div>
          {to && <ArrowRight className="h-4 w-4 text-muted-foreground/50" />}
        </div>
        <div className="mt-3">
          {loading ? (
            <Skeleton className="h-8 w-16 mb-1" />
          ) : (
            <p className="text-3xl font-semibold tracking-tight">{value}</p>
          )}
          <p className="text-sm font-medium mt-0.5">{label}</p>
          {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  )
  return to ? <Link to={to}>{content}</Link> : content
}

// ── Health dot ───────────────────────────────────────────────────────
function HealthIcon({ status }: { status: string }) {
  const s = status?.toLowerCase()
  if (s === 'ok') return <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
  if (s === 'degraded') return <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
  return <XCircle className="h-4 w-4 text-destructive shrink-0" />
}

// ── Dashboard ────────────────────────────────────────────────────────
function Dashboard() {
  const { data: vms, isLoading: vmsLoading, error: vmsError } = useVMs()
  const { data: health, isLoading: healthLoading } = useHealth()
  const { data: volumes, isLoading: volumesLoading, error: volumesError } = useDataVolumes()
  const { data: nodes, isLoading: nodesLoading } = useNodes()
  const globalEvents = useSSEStore((s) => s.globalEvents)
  const connectionState = useSSEStore((s) => s.connectionState['/events/vms'])

  // VM status breakdown
  const vmsByStatus = vms?.reduce<Record<string, number>>((acc, vm) => {
    const s = getVMStatus(vm)
    acc[s] = (acc[s] ?? 0) + 1
    return acc
  }, {}) ?? {}

  const runningCount = vmsByStatus['Running'] ?? 0

  return (
    <div className="space-y-6">
      <TopBar
        title="Dashboard"
        description="Overview of your KubeVirt cluster"
        actions={
          <Button asChild size="sm">
            <Link to="/vms/create">
              <Plus className="h-4 w-4 mr-1" />
              Create VM
            </Link>
          </Button>
        }
      />

      {vmsError && <ErrorAlert message={getErrorMessage(vmsError)} />}

      {/* ── Summary stats ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={<Server className="h-5 w-5" />}
          label="Virtual Machines"
          value={vmsLoading ? '—' : (vms?.length ?? 0)}
          sub={vmsLoading ? undefined : `${runningCount} running`}
          loading={vmsLoading}
          to="/vms"
        />
        <StatCard
          icon={<HardDrive className="h-5 w-5" />}
          label="DataVolumes"
          value={volumesLoading ? '—' : volumesError ? 'N/A' : (volumes?.length ?? 0)}
          sub={volumesError ? 'CDI not installed' : undefined}
          loading={volumesLoading}
          to="/storage"
        />
        <StatCard
          icon={<Activity className="h-5 w-5" />}
          label="Nodes"
          value={nodesLoading ? '—' : (nodes?.length ?? 0)}
          loading={nodesLoading}
          to="/admin"
        />
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="text-muted-foreground">
              {healthLoading ? (
                <Skeleton className="h-5 w-5 rounded-full" />
              ) : (
                <HealthIcon status={health?.status ?? 'unknown'} />
              )}
            </div>
            <div className="mt-3">
              {healthLoading ? (
                <Skeleton className="h-8 w-20 mb-1" />
              ) : (
                <p className="text-3xl font-semibold tracking-tight capitalize">
                  {health?.status ?? '—'}
                </p>
              )}
              <p className="text-sm font-medium mt-0.5">Cluster Health</p>
              {health && (
                <p className="text-xs text-muted-foreground mt-0.5">v{health.version}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* ── VM status breakdown ── */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">VM Status Breakdown</CardTitle>
              <Link to="/vms">
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
                  View all <ArrowRight className="h-3 w-3" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {vmsLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full rounded" />
                ))}
              </div>
            ) : !vms?.length ? (
              <div className="py-8 text-center">
                <p className="text-sm text-muted-foreground">No VMs yet</p>
                <Button asChild size="sm" className="mt-3">
                  <Link to="/vms/create">Create your first VM</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {Object.entries(vmsByStatus)
                  .sort(([, a], [, b]) => b - a)
                  .map(([status, count]) => (
                    <div key={status} className="flex items-center justify-between">
                      <VMStatusBadge status={status} />
                      <div className="flex items-center gap-3 flex-1 mx-3">
                        <div className="flex-1 bg-muted rounded-full h-1.5">
                          <div
                            className="h-1.5 rounded-full bg-primary/60"
                            style={{ width: `${(count / (vms?.length ?? 1)) * 100}%` }}
                          />
                        </div>
                      </div>
                      <span className="text-sm font-medium w-6 text-right">{count}</span>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Recent VMs ── */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Recent VMs</CardTitle>
              <Link to="/vms">
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
                  View all <ArrowRight className="h-3 w-3" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {vmsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-16 ml-auto" />
                  </div>
                ))}
              </div>
            ) : !vms?.length ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No VMs yet</p>
            ) : (
              <div className="space-y-2">
                {[...vms]
                  .sort((a, b) =>
                    (b.metadata.creationTimestamp ?? '').localeCompare(
                      a.metadata.creationTimestamp ?? '',
                    ),
                  )
                  .slice(0, 6)
                  .map((vm) => (
                    <div key={vm.metadata.name} className="flex items-center justify-between gap-2">
                      <Link
                        to="/vms/$name"
                        params={{ name: vm.metadata.name }}
                        className="text-sm font-medium hover:underline truncate max-w-[160px]"
                      >
                        {vm.metadata.name}
                      </Link>
                      <div className="flex items-center gap-2 shrink-0">
                        <VMStatusBadge status={getVMStatus(vm)} />
                        <span className="text-xs text-muted-foreground">
                          {formatAge(vm.metadata.creationTimestamp)}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Health details ── */}
      {health && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">System Health</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Kubernetes', value: health.kubernetes },
                { label: 'KubeVirt', value: health.kubevirt },
                { label: 'RQLite', value: health.rqlite },
                { label: 'API Version', value: health.version },
              ].map(({ label, value }) => (
                <div key={label} className="flex flex-col gap-1">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <Badge
                    variant="outline"
                    className={`text-xs w-fit ${
                      value?.toLowerCase() === 'ok' || value?.toLowerCase() === 'running'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-muted'
                    }`}
                  >
                    {value || '—'}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Live events ── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">Live Events</CardTitle>
        </CardHeader>
        <CardContent>
          <EventFeed
            events={globalEvents.slice(0, 30)}
            connectionState={connectionState}
            maxHeight="260px"
          />
        </CardContent>
      </Card>
    </div>
  )
}
