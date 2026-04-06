import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Separator } from '@/components/ui/separator'
import { TopBar } from '@/components/layout/TopBar'
import { VMStatusBadge } from '@/components/shared/VMStatusBadge'
import { VMPowerActions } from '@/components/vm/VMPowerActions'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import { EventFeed } from '@/components/events/EventFeed'
import { CardSkeleton } from '@/components/shared/LoadingSkeleton'
import { useVM, useDeleteVM } from '@/hooks/queries/useVMs'
import {
  useVMCPU,
  useVMMemory,
  useHotplugCPU,
  useHotplugMemory,
  useVMMigration,
  useStartMigration,
  useCancelMigration,
} from '@/hooks/queries/useVMCompute'
import {
  useSnapshots,
  useCreateSnapshot,
  useDeleteSnapshot,
  useRestoreSnapshot,
  useVolumes,
  useDetachVolume,
  useCloneVM,
} from '@/hooks/queries/useVMVolumes'
import { useInterfaces, useRemoveInterface } from '@/hooks/queries/useVMNetwork'
import { useSingleVMEvents } from '@/hooks/useSingleVMEvents'
import { useSSEStore } from '@/store/sseStore'
import { getVMStatus } from '@/types/vm'
import { formatAge, formatDate, formatCPU, formatMemory, formatMemoryMb } from '@/lib/formatters'
import {
  Cpu,
  MemoryStick,
  HardDrive,
  Network,
  Trash2,
  Copy,
  ArrowRight,
} from 'lucide-react'
import { getErrorMessage } from '@/api/client'

export const Route = createFileRoute('/vms/$name')({
  component: VMDetailPage,
})

function VMDetailPage() {
  const { name } = Route.useParams()
  const navigate = useNavigate()
  const { data: vm, isLoading } = useVM(name)
  const deleteVM = useDeleteVM()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const { connectionState } = useSingleVMEvents(name)
  const vmEvents = useSSEStore((s) => s.vmEvents[name] ?? [])

  if (isLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    )
  }

  if (!vm) {
    return <p className="text-muted-foreground text-sm">VM not found.</p>
  }

  const status = getVMStatus(vm)

  const handleDelete = () => {
    deleteVM.mutate(name, {
      onSuccess: () => navigate({ to: '/vms' }),
    })
  }

  return (
    <div>
      <TopBar
        title={name}
        description={`${vm.metadata.namespace} · created ${formatAge(vm.metadata.creationTimestamp)}`}
        actions={
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="h-4 w-4 mr-1" />
            Delete
          </Button>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList className="mb-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="compute">Compute</TabsTrigger>
          <TabsTrigger value="network">Network</TabsTrigger>
          <TabsTrigger value="storage">Storage</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
        </TabsList>

        {/* ── Overview ── */}
        <TabsContent value="overview">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <VMStatusBadge status={status} />
                  <span className="text-xs text-muted-foreground">{vm.status?.phase ?? '—'}</span>
                </div>
                <Separator />
                <VMPowerActions vm={vm} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Spec</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Cpu className="h-3.5 w-3.5" /> CPU
                  </span>
                  <span>{formatCPU(vm.spec.template?.spec?.domain?.cpu?.cores)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <MemoryStick className="h-3.5 w-3.5" /> Memory
                  </span>
                  <span>{formatMemory(vm.spec.template?.spec?.domain?.resources?.requests?.memory)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Run Strategy</span>
                  <Badge variant="outline" className="text-xs">
                    {vm.spec.runStrategy ?? (vm.spec.running ? 'Running' : 'Halted')}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Namespace</span>
                  <span className="font-mono text-xs">{vm.metadata.namespace}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span className="text-xs">{formatDate(vm.metadata.creationTimestamp)}</span>
                </div>
              </CardContent>
            </Card>

            {vm.metadata.labels && Object.keys(vm.metadata.labels).length > 0 && (
              <Card className="md:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Labels</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1.5">
                  {Object.entries(vm.metadata.labels).map(([k, v]) => (
                    <Badge key={k} variant="secondary" className="font-mono text-xs">
                      {k}={v}
                    </Badge>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* ── Compute ── */}
        <TabsContent value="compute">
          <ComputeTab name={name} />
        </TabsContent>

        {/* ── Network ── */}
        <TabsContent value="network">
          <NetworkTab name={name} />
        </TabsContent>

        {/* ── Storage ── */}
        <TabsContent value="storage">
          <StorageTab vmName={name} />
        </TabsContent>

        {/* ── Events ── */}
        <TabsContent value="events">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Live Events</CardTitle>
            </CardHeader>
            <CardContent>
              <EventFeed events={vmEvents} connectionState={connectionState} maxHeight="500px" />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete VM "${name}"?`}
        description="This will permanently delete the virtual machine. This action cannot be undone."
        actionLabel="Delete VM"
        onConfirm={handleDelete}
        loading={deleteVM.isPending}
      />
    </div>
  )
}

/* ── Compute Tab ── */
function ComputeTab({ name }: { name: string }) {
  const { data: cpu } = useVMCPU(name)
  const { data: memory } = useVMMemory(name)
  const { data: migration } = useVMMigration(name)
  const hotplugCPU = useHotplugCPU(name)
  const hotplugMem = useHotplugMemory(name)
  const startMig = useStartMigration(name)
  const cancelMig = useCancelMigration(name)

  const [cpuSockets, setCpuSockets] = useState('1')
  const [addMemMb, setAddMemMb] = useState('512')

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* CPU Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-1.5">
            <Cpu className="h-4 w-4" /> CPU
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <pre className="text-xs bg-muted p-2 rounded overflow-auto max-h-32">
            {JSON.stringify(cpu ?? {}, null, 2)}
          </pre>
          <Separator />
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Label className="text-xs">Add CPU Sockets</Label>
              <Input
                type="number"
                min={1}
                max={8}
                value={cpuSockets}
                onChange={(e) => setCpuSockets(e.target.value)}
                className="h-8 mt-1"
              />
            </div>
            <Button
              size="sm"
              onClick={() => hotplugCPU.mutate(parseInt(cpuSockets))}
              disabled={hotplugCPU.isPending}
            >
              Hotplug
            </Button>
          </div>
          <ErrorAlert message={hotplugCPU.error ? getErrorMessage(hotplugCPU.error) : null} />
        </CardContent>
      </Card>

      {/* Memory Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-1.5">
            <MemoryStick className="h-4 w-4" /> Memory
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <pre className="text-xs bg-muted p-2 rounded overflow-auto max-h-32">
            {JSON.stringify(memory ?? {}, null, 2)}
          </pre>
          <Separator />
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Label className="text-xs">Add Memory (MiB)</Label>
              <Input
                type="number"
                min={256}
                step={256}
                value={addMemMb}
                onChange={(e) => setAddMemMb(e.target.value)}
                className="h-8 mt-1"
              />
            </div>
            <Button
              size="sm"
              onClick={() => hotplugMem.mutate(parseInt(addMemMb))}
              disabled={hotplugMem.isPending}
            >
              +{formatMemoryMb(parseInt(addMemMb) || 0)}
            </Button>
          </div>
          <ErrorAlert message={hotplugMem.error ? getErrorMessage(hotplugMem.error) : null} />
        </CardContent>
      </Card>

      {/* Migration Card */}
      <Card className="md:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-1.5">
            <ArrowRight className="h-4 w-4" /> Live Migration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <pre className="text-xs bg-muted p-2 rounded overflow-auto max-h-24">
            {JSON.stringify(migration ?? {}, null, 2)}
          </pre>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => startMig.mutate()} disabled={startMig.isPending}>
              Start Migration
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => cancelMig.mutate()}
              disabled={cancelMig.isPending}
            >
              Cancel Migration
            </Button>
          </div>
          <ErrorAlert message={startMig.error ? getErrorMessage(startMig.error) : cancelMig.error ? getErrorMessage(cancelMig.error) : null} />
        </CardContent>
      </Card>
    </div>
  )
}

/* ── Network Tab ── */
function NetworkTab({ name }: { name: string }) {
  const { data: interfaces, isLoading } = useInterfaces(name)
  const removeIface = useRemoveInterface(name)
  const [confirmIface, setConfirmIface] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-1.5">
            <Network className="h-4 w-4" /> Network Interfaces
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-8 bg-muted rounded animate-pulse" />
              ))}
            </div>
          ) : !interfaces || interfaces.length === 0 ? (
            <p className="text-sm text-muted-foreground">No interfaces</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead>MAC</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(
                  interfaces as Array<{
                    name?: string
                    ipAddresses?: string[]
                    macAddress?: string
                  }>
                ).map((iface, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-mono text-xs">{iface.name ?? `eth${i}`}</TableCell>
                    <TableCell className="text-xs">
                      {iface.ipAddresses?.join(', ') ?? '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{iface.macAddress ?? '—'}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => setConfirmIface(iface.name ?? `eth${i}`)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!confirmIface}
        onOpenChange={(o) => !o && setConfirmIface(null)}
        title={`Remove interface "${confirmIface}"?`}
        description="This will remove the network interface from the VM spec."
        actionLabel="Remove"
        onConfirm={() => {
          if (confirmIface)
            removeIface.mutate(confirmIface, { onSuccess: () => setConfirmIface(null) })
        }}
        loading={removeIface.isPending}
      />
    </div>
  )
}

/* ── Storage Tab ── */
function StorageTab({ vmName }: { vmName: string }) {
  const { data: volumes } = useVolumes(vmName)
  const { data: snapshots } = useSnapshots(vmName)
  const createSnap = useCreateSnapshot(vmName)
  const deleteSnap = useDeleteSnapshot(vmName)
  const restoreSnap = useRestoreSnapshot(vmName)
  const detachVol = useDetachVolume(vmName)
  const cloneVM = useCloneVM(vmName)

  const [snapName, setSnapName] = useState('')
  const [snapDialogOpen, setSnapDialogOpen] = useState(false)
  const [confirmSnap, setConfirmSnap] = useState<string | null>(null)
  const [cloneDialogOpen, setCloneDialogOpen] = useState(false)
  const [cloneTarget, setCloneTarget] = useState('')

  return (
    <div className="space-y-4">
      {/* Volumes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-1.5">
            <HardDrive className="h-4 w-4" /> Volumes
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!volumes || volumes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No volumes attached</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(
                  volumes as Array<{
                    name?: string
                    dataVolume?: unknown
                    persistentVolumeClaim?: unknown
                    containerDisk?: unknown
                  }>
                ).map((v, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-mono text-xs">{v.name ?? `vol-${i}`}</TableCell>
                    <TableCell className="text-xs">
                      {v.dataVolume
                        ? 'DataVolume'
                        : v.persistentVolumeClaim
                          ? 'PVC'
                          : v.containerDisk
                            ? 'ContainerDisk'
                            : 'Unknown'}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => detachVol.mutate(v.name ?? `vol-${i}`)}
                        disabled={detachVol.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Snapshots */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Snapshots</CardTitle>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setCloneDialogOpen(true)}>
              <Copy className="h-3.5 w-3.5 mr-1" /> Clone VM
            </Button>
            <Button size="sm" onClick={() => setSnapDialogOpen(true)}>
              + Snapshot
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!snapshots || snapshots.length === 0 ? (
            <p className="text-sm text-muted-foreground">No snapshots</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {snapshots.map((s) => (
                  <TableRow key={s.metadata.name}>
                    <TableCell className="font-mono text-xs">{s.metadata.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {s.status?.readyToUse ? 'Ready' : (s.status?.phase ?? 'Pending')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(s.metadata.creationTimestamp)}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-6 text-xs"
                          onClick={() =>
                            restoreSnap.mutate({ snap: s.metadata.name, body: {} })
                          }
                          disabled={restoreSnap.isPending}
                        >
                          Restore
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive"
                          onClick={() => setConfirmSnap(s.metadata.name)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create snapshot dialog */}
      <Dialog open={snapDialogOpen} onOpenChange={setSnapDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Snapshot</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Name (optional — auto-generated if empty)</Label>
              <Input
                className="mt-1"
                value={snapName}
                onChange={(e) => setSnapName(e.target.value)}
                placeholder="my-snapshot"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSnapDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                createSnap.mutate(
                  { name: snapName || undefined },
                  {
                    onSuccess: () => {
                      setSnapDialogOpen(false)
                      setSnapName('')
                    },
                  },
                )
              }}
              disabled={createSnap.isPending}
            >
              {createSnap.isPending ? 'Creating…' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clone VM dialog */}
      <Dialog open={cloneDialogOpen} onOpenChange={setCloneDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clone VM</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Target VM Name</Label>
              <Input
                className="mt-1"
                value={cloneTarget}
                onChange={(e) => setCloneTarget(e.target.value)}
                placeholder="my-vm-clone"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloneDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!cloneTarget || cloneVM.isPending}
              onClick={() =>
                cloneVM.mutate(
                  { targetName: cloneTarget },
                  {
                    onSuccess: () => {
                      setCloneDialogOpen(false)
                      setCloneTarget('')
                    },
                  },
                )
              }
            >
              {cloneVM.isPending ? 'Cloning…' : 'Clone'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete snapshot confirm */}
      <ConfirmDialog
        open={!!confirmSnap}
        onOpenChange={(o) => !o && setConfirmSnap(null)}
        title={`Delete snapshot "${confirmSnap}"?`}
        description="This will permanently delete the snapshot."
        onConfirm={() => {
          if (confirmSnap)
            deleteSnap.mutate(confirmSnap, { onSuccess: () => setConfirmSnap(null) })
        }}
        loading={deleteSnap.isPending}
      />
    </div>
  )
}
