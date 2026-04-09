import { useMemo, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
  useHotplugVolume,
  useUnplugVolume,
  useCloneVM,
  useAvailablePVs,
  useHotplugFromPV,
} from '@/hooks/queries/useVMVolumes'
import {
  useInterfaces,
  useAddInterface,
  useUpdateInterface,
  useRemoveInterface,
  useHotplugInterface,
  useUnplugInterface,
  useSSHService,
} from '@/hooks/queries/useVMNetwork'
import { useNodes } from '@/hooks/queries/useAdmin'
import { useSingleVMEvents } from '@/hooks/useSingleVMEvents'
import { useSSEStore } from '@/store/sseStore'
import { getVMStatus } from '@/types/vm'
import type { VirtualMachine, VMTemplateInterface } from '@/types/vm'
import { formatAge, formatDate, formatCPU, formatMemory, formatMemoryMb } from '@/lib/formatters'
import {
  Cpu,
  MemoryStick,
  HardDrive,
  Network,
  Trash2,
  Copy,
  ArrowRight,
  Pencil,
  Plug,
  PlugZap,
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
  const vmEvents = useSSEStore((s) => s.vmEvents[name]) ?? []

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
          <NetworkTab
            name={name}
            vm={vm}
            sshUsername={vm.metadata.annotations?.['kubevm.io/ssh-username']}
          />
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

/** Convert a Kubernetes quantity string (e.g. "2Gi", "512Mi") to MiB */
function parseMemoryToMib(s: string | undefined): number {
  if (!s) return 0
  const m = s.match(/^(\d+(?:\.\d+)?)(Ki|Mi|Gi|Ti)?$/)
  if (!m) return 0
  const n = parseFloat(m[1])
  const units: Record<string, number> = { Ki: 1 / 1024, Mi: 1, Gi: 1024, Ti: 1024 * 1024 }
  return n * (units[m[2] ?? ''] ?? 1)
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
          {/* Current CPU breakdown */}
          <div className="space-y-1.5 text-sm">
            {(() => {
              const sockets = cpu?.sockets ?? 1
              const cores = cpu?.cores ?? 1
              const threads = cpu?.threads ?? 1
              const maxSockets = cpu?.maxSockets ?? 4
              const total = sockets * cores * threads
              return (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Sockets</span>
                    <span className="font-mono">{sockets} / {maxSockets} max</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cores per socket</span>
                    <span className="font-mono">{cores}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Threads per core</span>
                    <span className="font-mono">{threads}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-medium">
                    <span>Total vCPUs</span>
                    <span className="font-mono text-primary">
                      {sockets} × {cores} × {threads} = {total}
                    </span>
                  </div>
                </>
              )
            })()}
          </div>
          <Separator />
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Label htmlFor="cpu-sockets-input" className="text-xs">Set Sockets (1 – {cpu?.maxSockets ?? 4})</Label>
              <Input
                id="cpu-sockets-input"
                type="number"
                min={1}
                max={cpu?.maxSockets ?? 4}
                value={cpuSockets}
                onChange={(e) => setCpuSockets(e.target.value)}
                className="h-8 mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Result: {cpuSockets || 1} × {cpu?.cores ?? 1} × {cpu?.threads ?? 1} = {(parseInt(cpuSockets) || 1) * (cpu?.cores ?? 1) * (cpu?.threads ?? 1)} vCPUs
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => hotplugCPU.mutate(parseInt(cpuSockets))}
              disabled={hotplugCPU.isPending}
            >
              Apply
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Live hotplug — changes take effect immediately while the VM is running.
          </p>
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
          {/* Current memory breakdown */}
          <div className="space-y-1.5 text-sm">
            {(() => {
              const currentStr = memory?.hugepages?.guest ?? memory?.memory?.memory
              const maxStr = memory?.hugepages?.maxGuest
              const currentMib = parseMemoryToMib(currentStr)
              const maxMib = parseMemoryToMib(maxStr)
              const headroomMib = maxMib > 0 ? maxMib - currentMib : null
              return (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Current</span>
                    <span className="font-mono">{formatMemory(currentStr)}</span>
                  </div>
                  {maxStr && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Maximum</span>
                      <span className="font-mono">{formatMemory(maxStr)}</span>
                    </div>
                  )}
                  {headroomMib !== null && (
                    <>
                      <Separator />
                      <div className="flex justify-between font-medium">
                        <span>Available headroom</span>
                        <span className="font-mono text-primary">{formatMemoryMb(headroomMib)}</span>
                      </div>
                    </>
                  )}
                </>
              )
            })()}
          </div>
          <Separator />
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Label htmlFor="add-mem-input" className="text-xs">Add Memory (MiB)</Label>
              <Input
                id="add-mem-input"
                type="number"
                min={256}
                step={256}
                value={addMemMb}
                onChange={(e) => setAddMemMb(e.target.value)}
                className="h-8 mt-1"
              />
              {(() => {
                const currentStr = memory?.hugepages?.guest ?? memory?.memory?.memory
                const currentMib = parseMemoryToMib(currentStr)
                const addMib = parseInt(addMemMb) || 0
                if (addMib > 0 && currentMib > 0) {
                  return (
                    <p className="text-xs text-muted-foreground mt-1">
                      New total will be: {formatMemoryMb(currentMib + addMib)}
                    </p>
                  )
                }
                return null
              })()}
            </div>
            <Button
              size="sm"
              onClick={() => hotplugMem.mutate(parseInt(addMemMb))}
              disabled={hotplugMem.isPending}
            >
              +{formatMemoryMb(parseInt(addMemMb) || 0)}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Live hotplug — memory is added to the running VM up to the configured maximum.
          </p>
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
        <CardContent className="space-y-4">
          {(() => {
            const latest = migration?.items?.[migration.items.length - 1]
            const phase = latest?.status?.phase
            const state = latest?.status?.migrationState
            const timestamps = latest?.status?.phaseTransitionTimestamps ?? []
            const isActive = phase && !['Succeeded', 'Failed'].includes(phase)

            const phaseVariant = (p?: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
              if (p === 'Succeeded') return 'default'
              if (p === 'Failed') return 'destructive'
              if (p && isActive) return 'secondary'
              return 'outline'
            }

            return (
              <>
                {latest ? (
                  <div className="space-y-3">
                    {/* Header row */}
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-mono text-muted-foreground">{latest.metadata.name}</span>
                      <Badge variant={phaseVariant(phase)}>{phase ?? 'Unknown'}</Badge>
                    </div>

                    {/* Source / target nodes */}
                    {(state?.sourceNode || state?.targetNode) && (
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        {state.sourceNode && (
                          <div className="bg-muted rounded px-2 py-1.5">
                            <p className="text-xs text-muted-foreground mb-0.5">Source node</p>
                            <p className="font-mono text-xs">{state.sourceNode}</p>
                          </div>
                        )}
                        {state.targetNode && (
                          <div className="bg-muted rounded px-2 py-1.5">
                            <p className="text-xs text-muted-foreground mb-0.5">Target node</p>
                            <p className="font-mono text-xs">{state.targetNode}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Phase timeline */}
                    {timestamps.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground font-medium">Phase timeline</p>
                        {timestamps.map((t) => (
                          <div key={t.phase} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className={`h-1.5 w-1.5 rounded-full ${t.phase === 'Failed' ? 'bg-destructive' : t.phase === 'Succeeded' ? 'bg-green-500' : 'bg-primary'}`} />
                              <span className="text-muted-foreground">{t.phase}</span>
                            </div>
                            <span className="font-mono text-muted-foreground">{formatDate(t.phaseTransitionTimestamp)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No migration in progress.</p>
                )}

                <Separator />

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => startMig.mutate()}
                    disabled={startMig.isPending || !!isActive}
                  >
                    {startMig.isPending ? 'Starting…' : 'Start Migration'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => cancelMig.mutate()}
                    disabled={cancelMig.isPending || !isActive}
                  >
                    {cancelMig.isPending ? 'Cancelling…' : 'Cancel Migration'}
                  </Button>
                </div>
                <ErrorAlert message={startMig.error ? getErrorMessage(startMig.error) : cancelMig.error ? getErrorMessage(cancelMig.error) : null} />
              </>
            )
          })()}
        </CardContent>
      </Card>
    </div>
  )
}

/* ── Network Tab ── */
type InterfaceBindingType = 'masquerade' | 'bridge' | 'sriov' | 'slirp'
const BINDING_TYPE_DESCRIPTIONS: Record<InterfaceBindingType, string> = {
  masquerade: ' — NAT (recommended)',
  bridge: ' — L2 bridge',
  sriov: ' — SR-IOV passthrough',
  slirp: ' — userspace (legacy)',
}
const MODEL_DESCRIPTIONS: Record<string, string> = {
  virtio: ' (best performance)',
  e1000: ' (Intel, broad compatibility)',
  e1000e: ' (Intel, newer)',
  rtl8139: ' (legacy)',
}

function getInterfaceBindingType(iface?: VMTemplateInterface): InterfaceBindingType | undefined {
  if (!iface) return undefined
  if (iface.bridge) return 'bridge'
  if (iface.sriov) return 'sriov'
  if (iface.slirp) return 'slirp'
  if (iface.masquerade) return 'masquerade'
  return undefined
}

function NetworkTab({ name, vm, sshUsername }: { name: string; vm: VirtualMachine; sshUsername?: string }) {
  const { data: sshSvc, isLoading: sshSvcLoading, isError: sshSvcError } = useSSHService(name)
  const { data: nodes, isLoading: nodesLoading } = useNodes()
  const nodePort = sshSvc?.spec?.ports?.find((p) => p.name === 'ssh')?.nodePort
  const nodeIP = nodes
    ?.find((n) => n.addresses?.some((a) => a.type === 'InternalIP'))
    ?.addresses?.find((a) => a.type === 'InternalIP')?.address
  const sshLoading = sshSvcLoading || nodesLoading
  const sshCmd = sshUsername && nodePort && nodeIP
    ? `ssh ${sshUsername}@${nodeIP} -p ${nodePort}`
    : null

  const { data: interfaces, isLoading } = useInterfaces(name)
  const addIface = useAddInterface(name)
  const updateIface = useUpdateInterface(name)
  const removeIface = useRemoveInterface(name)
  const hotplugIface = useHotplugInterface(name)
  const unplugIface = useUnplugInterface(name)

  // Remove confirm
  const [confirmIface, setConfirmIface] = useState<string | null>(null)
  // Hotplug confirm
  const [hotplugConfirm, setHotplugConfirm] = useState<string | null>(null)
  // Unplug confirm
  const [unplugConfirm, setUnplugConfirm] = useState<string | null>(null)

  // Add dialog
  const [addOpen, setAddOpen] = useState(false)
  const [addName, setAddName] = useState('')
  const [addType, setAddType] = useState<'masquerade' | 'bridge' | 'sriov' | 'slirp' | ''>('')
  const [addNetwork, setAddNetwork] = useState('')
  const [addMac, setAddMac] = useState('')
  const [addModel, setAddModel] = useState('')

  const vmTemplateInterfaces = vm.spec.template?.spec?.domain?.devices?.interfaces ?? []
  const vmNetworks = vm.spec.template?.spec?.networks ?? []

  const bindingTypeOptions = useMemo(() => {
    const fromVM = vmTemplateInterfaces
      .map(getInterfaceBindingType)
      .filter((v): v is InterfaceBindingType => !!v)
    const preferredOrder: InterfaceBindingType[] = ['masquerade', 'bridge', 'sriov', 'slirp']
    return Array.from(new Set([...fromVM, ...preferredOrder]))
  }, [vmTemplateInterfaces])

  const modelOptions = useMemo(() => {
    const fromVM = vmTemplateInterfaces
      .map((iface) => iface.model?.trim())
      .filter((model): model is string => !!model)
    return Array.from(new Set([...fromVM, 'virtio', 'e1000', 'e1000e', 'rtl8139']))
  }, [vmTemplateInterfaces])

  const multusNetworkOptions = useMemo(() => {
    const fromVM = vmNetworks
      .map((network) => network.multus?.networkName?.trim())
      .filter((network): network is string => !!network)
    return Array.from(new Set(fromVM))
  }, [vmNetworks])

  const suggestedInterfaceName = useMemo(() => `eth${interfaces?.length ?? 0}`, [interfaces?.length])

  // Edit/update dialog
  const [editIface, setEditIface] = useState<string | null>(null)
  const [editMac, setEditMac] = useState('')
  const [editModel, setEditModel] = useState('')

  function openEdit(ifaceName: string, mac?: string, model?: string) {
    setEditIface(ifaceName)
    setEditMac(mac ?? '')
    setEditModel(model ?? '')
  }

  function getDefaultNetworkForType(type: InterfaceBindingType) {
    return (type === 'bridge' || type === 'sriov') ? (multusNetworkOptions[0] ?? '') : ''
  }

  function openAddDialog() {
    const nextType = bindingTypeOptions[0] ?? 'masquerade'
    setAddName(suggestedInterfaceName)
    setAddType(nextType)
    setAddModel(modelOptions[0] ?? 'virtio')
    setAddNetwork(getDefaultNetworkForType(nextType))
    setAddMac('')
    setAddOpen(true)
  }

  function resetAdd() {
    setAddName('')
    setAddType('')
    setAddNetwork('')
    setAddMac('')
    setAddModel('')
  }

  return (
    <div className="space-y-4">
      {/* SSH Access Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-1.5">
            <Network className="h-4 w-4" /> SSH Access
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {sshLoading ? (
            <p className="text-xs text-muted-foreground">Loading SSH access info…</p>
          ) : !sshUsername ? (
            <p className="text-xs text-muted-foreground">No SSH credentials configured (VM was created without a username).</p>
          ) : sshSvcError ? (
            <p className="text-xs text-muted-foreground">SSH NodePort service not found for this VM.</p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">NodePort</span>
                <span className="font-mono text-xs">{nodePort ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Node IP</span>
                <span className="font-mono text-xs">{nodeIP ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Username</span>
                <span className="font-mono text-xs">{sshUsername}</span>
              </div>
              {sshCmd && (
                <>
                  <Separator />
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-muted px-2 py-1 rounded text-xs font-mono break-all">
                      {sshCmd}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigator.clipboard.writeText(sshCmd)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-1.5">
            <Network className="h-4 w-4" /> Network Interfaces
          </CardTitle>
          <Button size="sm" onClick={openAddDialog}>
            + Add Interface
          </Button>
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
                    model?: string
                  }>
                ).map((iface, i) => {
                  const ifaceName = iface.name ?? `eth${i}`
                  return (
                    <TableRow key={ifaceName}>
                      <TableCell className="font-mono text-xs">{ifaceName}</TableCell>
                      <TableCell className="text-xs">
                        {iface.ipAddresses?.join(', ') ?? '—'}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{iface.macAddress ?? '—'}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Edit interface"
                            onClick={() => openEdit(ifaceName, iface.macAddress, iface.model)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Hotplug interface"
                            onClick={() => setHotplugConfirm(ifaceName)}
                          >
                            <PlugZap className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Unplug interface"
                            onClick={() => setUnplugConfirm(ifaceName)}
                          >
                            <Plug className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:text-destructive"
                            title="Remove interface"
                            onClick={() => setConfirmIface(ifaceName)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add Interface Dialog */}
      <Dialog open={addOpen} onOpenChange={(o) => { setAddOpen(o); if (!o) resetAdd() }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Network Interface</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {/* Name — auto-suggested, editable */}
            <div>
              <Label className="text-xs">Name <span className="text-destructive">*</span></Label>
              <Input
                className="mt-1"
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                placeholder="eth1"
              />
              <p className="text-xs text-muted-foreground mt-0.5">Auto-suggested from existing interfaces.</p>
            </div>

            {/* Type — dropdown */}
            <div>
              <Label className="text-xs">Binding Type</Label>
              <Select
                value={addType}
                onValueChange={(v) => {
                  setAddType(v as typeof addType)
                  if (v === 'masquerade' || v === 'slirp') setAddNetwork('')
                  if ((v === 'bridge' || v === 'sriov') && !addNetwork) {
                    setAddNetwork(getDefaultNetworkForType(v as InterfaceBindingType))
                  }
                }}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {bindingTypeOptions.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                      {BINDING_TYPE_DESCRIPTIONS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Network — only shown for bridge/sriov */}
            {(addType === 'bridge' || addType === 'sriov') && (
              <div>
                <Label className="text-xs">Multus Network Name <span className="text-destructive">*</span></Label>
                {multusNetworkOptions.length > 0 ? (
                  <Select value={addNetwork} onValueChange={setAddNetwork}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select existing network" />
                    </SelectTrigger>
                    <SelectContent>
                      {multusNetworkOptions.map((network) => (
                        <SelectItem key={network} value={network}>{network}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    className="mt-1"
                    value={addNetwork}
                    disabled
                    aria-label="No Multus networks configured on this VM"
                    placeholder="No existing Multus networks found on this VM"
                  />
                )}
                <p className="text-xs text-muted-foreground mt-0.5">Pulled from this VM&apos;s existing network attachments.</p>
              </div>
            )}

            {/* Model — dropdown */}
            <div>
              <Label className="text-xs">NIC Model</Label>
              <Select value={addModel} onValueChange={setAddModel}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent>
                  {modelOptions.map((model) => (
                    <SelectItem key={model} value={model}>
                      {model}
                      {MODEL_DESCRIPTIONS[model] ?? ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* MAC — optional */}
            <div>
              <Label className="text-xs">MAC Address <span className="text-muted-foreground">(optional)</span></Label>
              <Input
                className="mt-1 font-mono"
                value={addMac}
                onChange={(e) => setAddMac(e.target.value)}
                placeholder="Leave blank to auto-assign"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAddOpen(false); resetAdd() }}>
              Cancel
            </Button>
            <Button
              disabled={!addName.trim() || ((addType === 'bridge' || addType === 'sriov') && !addNetwork.trim()) || addIface.isPending}
              onClick={() => {
                addIface.mutate(
                  {
                    name: addName.trim(),
                    type: addType || undefined,
                    network: addNetwork.trim() || undefined,
                    macAddress: addMac.trim() || undefined,
                    model: addModel || undefined,
                  },
                  {
                    onSuccess: () => {
                      setAddOpen(false)
                      resetAdd()
                    },
                  },
                )
              }}
            >
              {addIface.isPending ? 'Adding…' : 'Add Interface'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Interface Dialog */}
      <Dialog open={!!editIface} onOpenChange={(o) => !o && setEditIface(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Interface &quot;{editIface}&quot;</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label htmlFor="edit-iface-mac" className="text-xs">MAC Address</Label>
              <Input
                id="edit-iface-mac"
                className="mt-1"
                value={editMac}
                onChange={(e) => setEditMac(e.target.value)}
                placeholder="de:ad:be:ef:00:01"
              />
            </div>
            <div>
              <Label className="text-xs">NIC Model</Label>
              <Select value={editModel || 'virtio'} onValueChange={setEditModel}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="virtio">virtio (best performance)</SelectItem>
                  <SelectItem value="e1000">e1000 (Intel, broad compatibility)</SelectItem>
                  <SelectItem value="e1000e">e1000e (Intel, newer)</SelectItem>
                  <SelectItem value="rtl8139">rtl8139 (legacy)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditIface(null)}>
              Cancel
            </Button>
            <Button
              disabled={updateIface.isPending}
              onClick={() => {
                if (editIface)
                  updateIface.mutate(
                    {
                      iface: editIface,
                      body: {
                        macAddress: editMac.trim() || undefined,
                        model: editModel.trim() || undefined,
                      },
                    },
                    { onSuccess: () => setEditIface(null) },
                  )
              }}
            >
              {updateIface.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hotplug confirm */}
      <ConfirmDialog
        open={!!hotplugConfirm}
        onOpenChange={(o) => !o && setHotplugConfirm(null)}
        title={`Hotplug interface "${hotplugConfirm}"?`}
        description="This will hot-attach the network interface to the running VM."
        actionLabel="Hotplug"
        onConfirm={() => {
          if (hotplugConfirm)
            hotplugIface.mutate(hotplugConfirm, { onSuccess: () => setHotplugConfirm(null) })
        }}
        loading={hotplugIface.isPending}
      />

      {/* Unplug confirm */}
      <ConfirmDialog
        open={!!unplugConfirm}
        onOpenChange={(o) => !o && setUnplugConfirm(null)}
        title={`Unplug interface "${unplugConfirm}"?`}
        description="This will hot-detach the network interface from the running VM."
        actionLabel="Unplug"
        onConfirm={() => {
          if (unplugConfirm)
            unplugIface.mutate(unplugConfirm, { onSuccess: () => setUnplugConfirm(null) })
        }}
        loading={unplugIface.isPending}
      />

      {/* Remove confirm */}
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
  const { data: snapshots, isError: snapshotsError } = useSnapshots(vmName)
  const createSnap = useCreateSnapshot(vmName)
  const deleteSnap = useDeleteSnapshot(vmName)
  const restoreSnap = useRestoreSnapshot(vmName)
  const detachVol = useDetachVolume(vmName)
  const hotplugVol = useHotplugVolume(vmName)
  const unplugVol = useUnplugVolume(vmName)
  const cloneVM = useCloneVM(vmName)
  const { data: availablePVs, isLoading: pvsLoading } = useAvailablePVs()
  const hotplugFromPV = useHotplugFromPV(vmName)

  const [snapName, setSnapName] = useState('')
  const [snapDialogOpen, setSnapDialogOpen] = useState(false)
  const [confirmSnap, setConfirmSnap] = useState<string | null>(null)
  const [cloneDialogOpen, setCloneDialogOpen] = useState(false)
  const [cloneTarget, setCloneTarget] = useState('')

  // Hotplug volume dialog state
  const [hotplugVolOpen, setHotplugVolOpen] = useState(false)
  const [hvVolName, setHvVolName] = useState('')
  const [hvClaimName, setHvClaimName] = useState('')
  const [hvSelectedPV, setHvSelectedPV] = useState('')
  const [hvMode, setHvMode] = useState<'pv' | 'existing'>('pv')
  const [hvSourceType, setHvSourceType] = useState<'persistentVolumeClaim' | 'dataVolume'>('persistentVolumeClaim')
  const [hvBus, setHvBus] = useState<'virtio' | 'scsi' | 'sata'>('virtio')

  function resetHotplugVol() {
    setHvVolName('')
    setHvClaimName('')
    setHvSelectedPV('')
    setHvMode('pv')
    setHvSourceType('persistentVolumeClaim')
    setHvBus('virtio')
  }

  return (
    <div className="space-y-4">
      {/* Volumes */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-1.5">
            <HardDrive className="h-4 w-4" /> Volumes
          </CardTitle>
          <Button size="sm" onClick={() => { resetHotplugVol(); setHotplugVolOpen(true) }}>
            <PlugZap className="h-3.5 w-3.5 mr-1" /> Hotplug Volume
          </Button>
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
                  <TableRow key={v.name ?? `vol-${i}`}>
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
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Live-unplug this volume from the running VM"
                          onClick={() => unplugVol.mutate(v.name ?? `vol-${i}`)}
                          disabled={unplugVol.isPending}
                        >
                          <Plug className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          title="Remove volume from VM spec"
                          onClick={() => detachVol.mutate(v.name ?? `vol-${i}`)}
                          disabled={detachVol.isPending}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      {/* Hotplug Volume Dialog */}
      <Dialog open={hotplugVolOpen} onOpenChange={(o) => { setHotplugVolOpen(o); if (!o) resetHotplugVol() }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hotplug Volume to Running VM</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {/* Mode selector */}
            <div>
              <Label className="text-xs">Attach from</Label>
              <Select value={hvMode} onValueChange={(v) => { setHvMode(v as typeof hvMode); setHvClaimName(''); setHvSelectedPV(''); setHvVolName('') }}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pv">Available PersistentVolume (auto-create PVC)</SelectItem>
                  <SelectItem value="existing">Existing PVC / DataVolume</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {hvMode === 'pv' ? (
              <>
                <div>
                  <Label className="text-xs">Available PersistentVolume <span className="text-destructive">*</span></Label>
                  {pvsLoading ? (
                    <p className="text-xs text-muted-foreground mt-1">Loading available PVs…</p>
                  ) : !availablePVs || availablePVs.length === 0 ? (
                    <p className="text-xs text-destructive mt-1">No available PersistentVolumes found. Create one first via kubectl.</p>
                  ) : (
                    <Select
                      value={hvSelectedPV}
                      onValueChange={(pv) => {
                        setHvSelectedPV(pv)
                        if (!hvVolName) setHvVolName(pv.replace(/[^a-z0-9-]/gi, '-').toLowerCase())
                      }}
                    >
                      <SelectTrigger className="mt-1 font-mono">
                        <SelectValue placeholder="Select a PV…" />
                      </SelectTrigger>
                      <SelectContent>
                        {availablePVs.map((pv) => (
                          <SelectItem key={pv.name} value={pv.name}>
                            <span className="font-mono">{pv.name}</span>
                            <span className="text-muted-foreground ml-2 text-xs">{pv.capacity}</span>
                            {pv.storageClass && <span className="text-muted-foreground ml-1 text-xs">· {pv.storageClass}</span>}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">A PVC will be automatically created and bound to the selected PV.</p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <Label className="text-xs">PVC / DataVolume Claim Name <span className="text-destructive">*</span></Label>
                  <Input
                    className="mt-1 font-mono"
                    value={hvClaimName}
                    onChange={(e) => setHvClaimName(e.target.value)}
                    placeholder="my-pvc"
                  />
                </div>
                <div>
                  <Label className="text-xs">Source Type</Label>
                  <Select value={hvSourceType} onValueChange={(v) => setHvSourceType(v as typeof hvSourceType)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="persistentVolumeClaim">PersistentVolumeClaim</SelectItem>
                      <SelectItem value="dataVolume">DataVolume</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div>
              <Label className="text-xs">Volume Name <span className="text-destructive">*</span></Label>
              <Input
                className="mt-1 font-mono"
                value={hvVolName}
                onChange={(e) => setHvVolName(e.target.value)}
                placeholder="extra-disk"
              />
              <p className="text-xs text-muted-foreground mt-0.5">Name used to identify this volume inside the VM.</p>
            </div>
            <div>
              <Label className="text-xs">Disk Bus</Label>
              <Select value={hvBus} onValueChange={(v) => setHvBus(v as typeof hvBus)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="virtio">virtio (best performance)</SelectItem>
                  <SelectItem value="scsi">scsi</SelectItem>
                  <SelectItem value="sata">sata</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setHotplugVolOpen(false); resetHotplugVol() }}>
              Cancel
            </Button>
            <Button
              disabled={
                !hvVolName.trim() ||
                (hvMode === 'pv' ? !hvSelectedPV : !hvClaimName.trim()) ||
                hotplugFromPV.isPending || hotplugVol.isPending
              }
              onClick={() => {
                if (hvMode === 'pv') {
                  hotplugFromPV.mutate(
                    { volName: hvVolName.trim(), body: { pvName: hvSelectedPV, bus: hvBus } },
                    { onSuccess: () => { setHotplugVolOpen(false); resetHotplugVol() } },
                  )
                } else {
                  hotplugVol.mutate(
                    { volName: hvVolName.trim(), body: { claimName: hvClaimName.trim(), sourceType: hvSourceType, bus: hvBus } },
                    { onSuccess: () => { setHotplugVolOpen(false); resetHotplugVol() } },
                  )
                }
              }}
            >
              {hotplugFromPV.isPending || hotplugVol.isPending ? 'Attaching…' : 'Attach'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
          {snapshotsError ? (
            <p className="text-sm text-destructive">Failed to load snapshots — ensure the KubeVirt snapshot feature is enabled in your cluster.</p>
          ) : !snapshots || snapshots.length === 0 ? (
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
