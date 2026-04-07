import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { TableSkeleton, CardSkeleton } from '@/components/shared/LoadingSkeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import {
  useHealth, useComponents, useNodes, useFeatureGates, useSetFeatureGate,
} from '@/hooks/queries/useAdmin'
import { getErrorMessage } from '@/api/client'
import { ShieldCheck, CheckCircle2, XCircle, AlertCircle } from 'lucide-react'

export const Route = createFileRoute('/admin')({
  component: AdminPage,
})

function statusVariant(value: string | undefined): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (!value) return 'outline'
  const v = value.toLowerCase()
  if (v === 'ok' || v === 'true' || v === 'deployed' || v === 'running' || v === 'ready') return 'default'
  if (v === 'degraded' || v === 'false' || v === 'unknown') return 'secondary'
  return 'destructive'
}

function HealthIcon({ status }: { status: string }) {
  const s = status.toLowerCase()
  if (s === 'ok') return <CheckCircle2 className="h-4 w-4 text-emerald-500" />
  if (s === 'degraded') return <AlertCircle className="h-4 w-4 text-amber-500" />
  return <XCircle className="h-4 w-4 text-destructive" />
}

function HealthCard() {
  const { data: health, isLoading, error } = useHealth()

  if (isLoading) return <CardSkeleton />
  if (error) return <ErrorAlert message={getErrorMessage(error)} />
  if (!health) return null

  const rows = [
    { label: 'Kubernetes', value: health.kubernetes },
    { label: 'KubeVirt', value: health.kubevirt },
    { label: 'RQLite', value: health.rqlite },
    { label: 'Version', value: health.version },
  ]

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          <HealthIcon status={health.status} />
          System Health
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Overall</span>
          <Badge variant={statusVariant(health.status)} className="capitalize">{health.status}</Badge>
        </div>
        {rows.map(({ label, value }) => (
          <div key={label} className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{label}</span>
            <span className="font-mono text-xs">{value || '—'}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function NodesCard() {
  const { data: nodes, isLoading, error } = useNodes()

  return (
    <Card>
      <CardHeader><CardTitle>Nodes</CardTitle></CardHeader>
      <CardContent>
        {error && <ErrorAlert message={getErrorMessage(error)} />}
        {isLoading ? <TableSkeleton rows={3} cols={3} /> : !nodes?.length ? (
          <EmptyState icon={<ShieldCheck className="h-8 w-8" />} title="No nodes found" />
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Addresses</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {nodes.map((node) => (
                  <TableRow key={node.name}>
                    <TableCell className="font-medium text-sm font-mono">{node.name}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(node.status)} className="text-xs capitalize">
                        {node.status ?? 'Unknown'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {node.addresses?.map((a) => `${a.type}: ${a.address}`).join(', ') ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ComponentsCard() {
  const { data: components, isLoading, error } = useComponents()

  return (
    <Card>
      <CardHeader><CardTitle>Components</CardTitle></CardHeader>
      <CardContent>
        {error && <ErrorAlert message={getErrorMessage(error)} />}
        {isLoading ? <TableSkeleton rows={4} cols={2} /> : !components?.length ? (
          <EmptyState icon={<ShieldCheck className="h-8 w-8" />} title="No components found" />
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Component</TableHead>
                  <TableHead>Phase</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {components.map((comp) => (
                  <TableRow key={comp.name}>
                    <TableCell className="font-medium text-sm">{comp.name}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(comp.phase)} className="text-xs capitalize">
                        {comp.phase}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function FeatureGatesCard() {
  const { data: gates, isLoading, error } = useFeatureGates()
  const setGate = useSetFeatureGate()

  return (
    <Card>
      <CardHeader><CardTitle>Feature Gates</CardTitle></CardHeader>
      <CardContent>
        {error && <ErrorAlert message={getErrorMessage(error)} />}
        {isLoading ? <TableSkeleton rows={4} cols={2} /> : !gates?.length ? (
          <EmptyState icon={<ShieldCheck className="h-8 w-8" />} title="No feature gates" />
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Feature Gate</TableHead>
                  <TableHead className="w-[80px]">Enabled</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {gates.map((gate) => (
                  <TableRow key={gate.name}>
                    <TableCell className="font-mono text-sm">{gate.name}</TableCell>
                    <TableCell>
                      <Switch
                        checked={gate.enabled}
                        disabled={setGate.isPending}
                        onCheckedChange={(enabled) =>
                          setGate.mutate({ gate: gate.name, body: { enabled } })
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function AdminPage() {
  return (
    <div className="space-y-4">
      <TopBar title="Admin" description="Cluster administration and system status" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <HealthCard />
        <ComponentsCard />
      </div>

      <NodesCard />
      <FeatureGatesCard />
    </div>
  )
}
