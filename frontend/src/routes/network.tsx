import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { TopBar } from '@/components/layout/TopBar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { TableSkeleton } from '@/components/shared/LoadingSkeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import {
  useDNSRecords, useCreateDNS, useDeleteDNS,
  useNetworkPolicies, useDeleteNetworkPolicy,
  useServices, useDeleteService,
} from '@/hooks/queries/useNetwork'
import { getErrorMessage } from '@/api/client'
import { Network, Trash2 } from 'lucide-react'

export const Route = createFileRoute('/network')({
  component: NetworkPage,
})

// ── DNS ──────────────────────────────────────────────────────────────
const IP_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/
const dnsSchema = z.object({
  hostname: z.string().min(1, 'Hostname is required'),
  vmName: z.string().min(1, 'VM name is required'),
  ip: z.string().regex(IP_REGEX, 'Must be a valid IPv4 address'),
})
type DNSFormValues = z.infer<typeof dnsSchema>

function DNSTab() {
  const { data: records, isLoading, error } = useDNSRecords()
  const createDNS = useCreateDNS()
  const deleteDNS = useDeleteDNS()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const form = useForm<DNSFormValues>({
    resolver: zodResolver(dnsSchema),
    defaultValues: { hostname: '', vmName: '', ip: '' },
  })

  const handleCreate = form.handleSubmit((data) => {
    createDNS.mutate(data, {
      onSuccess: () => form.reset(),
      onError: (err) => form.setError('root', { message: getErrorMessage(err) }),
    })
  })

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Add DNS Record</CardTitle></CardHeader>
        <CardContent>
          {form.formState.errors.root && (
            <div className="mb-4">
              <ErrorAlert message={form.formState.errors.root.message ?? 'An error occurred.'} />
            </div>
          )}
          <Form {...form}>
            <form className="space-y-3" onSubmit={handleCreate}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <FormField control={form.control} name="hostname" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hostname</FormLabel>
                    <FormControl><Input placeholder="vm.local" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="vmName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>VM Name</FormLabel>
                    <FormControl><Input placeholder="my-vm" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="ip" render={({ field }) => (
                  <FormItem>
                    <FormLabel>IP Address</FormLabel>
                    <FormControl><Input placeholder="10.0.0.1" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <Button type="submit" disabled={createDNS.isPending}>
                {createDNS.isPending ? 'Adding...' : 'Add Record'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>DNS Records</CardTitle></CardHeader>
        <CardContent>
          {error && <ErrorAlert message={getErrorMessage(error)} />}
          {isLoading ? <TableSkeleton rows={3} cols={4} /> : !records?.length ? (
            <EmptyState icon={<Network className="h-8 w-8" />} title="No DNS records" description="Add a DNS record to map hostnames to VM IPs." />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hostname</TableHead>
                    <TableHead>VM Name</TableHead>
                    <TableHead>IP</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((rec) => (
                    <TableRow key={rec.hostname}>
                      <TableCell className="font-mono text-sm">{rec.hostname}</TableCell>
                      <TableCell className="text-sm">{rec.vmName}</TableCell>
                      <TableCell className="font-mono text-sm text-muted-foreground">{rec.ip}</TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(rec.hostname)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={`Delete DNS record "${deleteTarget ?? ''}"?`}
        description="This hostname mapping will be removed."
        actionLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deleteDNS.mutate(deleteTarget, { onSuccess: () => setDeleteTarget(null) })
        }}
        loading={deleteDNS.isPending}
      />
    </div>
  )
}

// ── Network Policies ──────────────────────────────────────────────────
function PoliciesTab() {
  const { data: policies, isLoading, error } = useNetworkPolicies()
  const deletePolicy = useDeleteNetworkPolicy()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Network Policies</CardTitle></CardHeader>
        <CardContent>
          {error && <ErrorAlert message={getErrorMessage(error)} />}
          {isLoading ? <TableSkeleton rows={4} cols={3} /> : !policies?.length ? (
            <EmptyState icon={<Network className="h-8 w-8" />} title="No network policies" description="No Kubernetes NetworkPolicy resources found." />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Namespace</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {policies.map((policy) => (
                    <TableRow key={policy.metadata.name}>
                      <TableCell className="font-medium text-sm">{policy.metadata.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{policy.metadata.namespace}</TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(policy.metadata.name)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={`Delete policy "${deleteTarget ?? ''}"?`}
        description="This network policy will be removed from the cluster."
        actionLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deletePolicy.mutate(deleteTarget, { onSuccess: () => setDeleteTarget(null) })
        }}
        loading={deletePolicy.isPending}
      />
    </div>
  )
}

// ── Services ─────────────────────────────────────────────────────────
function ServicesTab() {
  const { data: services, isLoading, error } = useServices()
  const deleteService = useDeleteService()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Kubernetes Services</CardTitle></CardHeader>
        <CardContent>
          {error && <ErrorAlert message={getErrorMessage(error)} />}
          {isLoading ? <TableSkeleton rows={4} cols={5} /> : !services?.length ? (
            <EmptyState icon={<Network className="h-8 w-8" />} title="No services" description="No Kubernetes Services found for VMs." />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Namespace</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Cluster IP</TableHead>
                    <TableHead>Ports</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {services.map((svc) => (
                    <TableRow key={svc.metadata.name}>
                      <TableCell className="font-medium text-sm">{svc.metadata.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{svc.metadata.namespace}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{svc.spec?.type ?? '—'}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{svc.spec?.clusterIP ?? '—'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {svc.spec?.ports?.map((p) => `${p.port}:${p.targetPort}`).join(', ') ?? '—'}
                      </TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(svc.metadata.name)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={`Delete service "${deleteTarget ?? ''}"?`}
        description="This Kubernetes Service will be permanently removed."
        actionLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deleteService.mutate(deleteTarget, { onSuccess: () => setDeleteTarget(null) })
        }}
        loading={deleteService.isPending}
      />
    </div>
  )
}

// ── Page ─────────────────────────────────────────────────────────────
function NetworkPage() {
  return (
    <div className="space-y-4">
      <TopBar title="Network" description="DNS records, network policies, and services" />
      <Tabs defaultValue="dns">
        <TabsList>
          <TabsTrigger value="dns">DNS Records</TabsTrigger>
          <TabsTrigger value="policies">Network Policies</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
        </TabsList>
        <TabsContent value="dns" className="mt-4"><DNSTab /></TabsContent>
        <TabsContent value="policies" className="mt-4"><PoliciesTab /></TabsContent>
        <TabsContent value="services" className="mt-4"><ServicesTab /></TabsContent>
      </Tabs>
    </div>
  )
}
