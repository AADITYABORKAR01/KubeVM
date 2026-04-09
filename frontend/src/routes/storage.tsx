import { useState, useEffect } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { DNS_1123_REGEX } from '@/lib/validation'
import { TopBar } from '@/components/layout/TopBar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { TableSkeleton } from '@/components/shared/LoadingSkeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import { useDataVolumes, useCreateDataVolume, useDeleteDataVolume, useStorageClasses } from '@/hooks/queries/useStorage'
import { formatAge } from '@/lib/formatters'
import { getErrorMessage } from '@/api/client'
import { HardDrive, Trash2 } from 'lucide-react'
import type { CreateDataVolumeRequest } from '@/types/storage'

export const Route = createFileRoute('/storage')({
  component: StoragePage,
})

const createDVSchema = z.object({
  name: z.string().min(1, 'Name is required').max(63).regex(DNS_1123_REGEX, 'Must be a valid DNS name (lowercase, numbers, hyphens).'),
  storageClass: z.string().min(1, 'Storage class is required — without one the volume will stay Pending.'),
  sizeGi: z.number().int().min(1, 'Size must be at least 1 GiB'),
  sourceType: z.enum(['blank', 'http', 'registry']),
  sourceUrl: z.string().optional(),
})

type CreateDVFormValues = z.infer<typeof createDVSchema>

function phaseVariant(phase: string | undefined): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (!phase) return 'outline'
  if (phase === 'Succeeded') return 'default'
  if (phase.includes('Error') || phase.includes('Failed')) return 'destructive'
  return 'secondary'
}

function StoragePage() {
  const { data: volumes, isLoading, error } = useDataVolumes()
  const { data: storageClasses, isLoading: scLoading } = useStorageClasses()
  const createDV = useCreateDataVolume()
  const deleteDV = useDeleteDataVolume()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const defaultSC = storageClasses?.find((sc) => sc.isDefault)?.name ?? ''

  const form = useForm<CreateDVFormValues>({
    resolver: zodResolver(createDVSchema),
    defaultValues: { name: '', storageClass: '', sizeGi: 10, sourceType: 'blank', sourceUrl: '' },
  })

  // Auto-fill the default storage class once it loads
  useEffect(() => {
    if (defaultSC && !form.getValues('storageClass')) {
      form.setValue('storageClass', defaultSC)
    }
  }, [defaultSC, form])

  const watchedSource = form.watch('sourceType')

  const handleCreate = form.handleSubmit((data) => {
    if (data.sourceType !== 'blank' && !data.sourceUrl?.trim()) {
      form.setError('sourceUrl', { message: 'URL is required for this source type.' })
      return
    }
    const body: CreateDataVolumeRequest = {
      name: data.name,
      storageClass: data.storageClass,
      sizeGi: data.sizeGi,
      sourceType: data.sourceType,
      sourceUrl: data.sourceType !== 'blank' ? data.sourceUrl : undefined,
    }
    createDV.mutate(body, {
      onSuccess: () => form.reset(),
      onError: (err) => form.setError('root', { message: getErrorMessage(err) }),
    })
  })

  return (
    <div className="space-y-4">
      <TopBar
        title="Storage"
        description={`${volumes?.length ?? 0} DataVolume${volumes?.length !== 1 ? 's' : ''}`}
      />

      <Card>
        <CardHeader><CardTitle>Create DataVolume</CardTitle></CardHeader>
        <CardContent>
          {form.formState.errors.root && (
            <div className="mb-4">
              <ErrorAlert message={form.formState.errors.root.message ?? 'An error occurred.'} />
            </div>
          )}
          <Form {...form}>
            <form className="space-y-3" onSubmit={handleCreate}>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl><Input placeholder="my-volume" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="storageClass"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Storage Class <span className="text-destructive">*</span></FormLabel>
                      {scLoading ? (
                        <FormControl><Input placeholder="Loading…" disabled /></FormControl>
                      ) : !storageClasses?.length ? (
                        <FormControl><Input placeholder="No storage classes found" disabled className="text-destructive" /></FormControl>
                      ) : (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger></FormControl>
                          <SelectContent>
                            {storageClasses.map((sc) => (
                              <SelectItem key={sc.name} value={sc.name}>
                                {sc.name}
                                {sc.isDefault && <span className="ml-1 text-xs text-muted-foreground">(default)</span>}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sizeGi"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Size (GiB)</FormLabel>
                      <FormControl>
                        <Input type="number" min={1} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sourceType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Source Type</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="blank">Blank</SelectItem>
                          <SelectItem value="http">HTTP URL</SelectItem>
                          <SelectItem value="registry">Container Registry</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {watchedSource !== 'blank' && (
                <FormField
                  control={form.control}
                  name="sourceUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{watchedSource === 'http' ? 'Image URL' : 'Registry URL'}</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={watchedSource === 'http' ? 'https://example.com/disk.img' : 'docker://registry/image:tag'}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <Button type="submit" disabled={createDV.isPending}>
                {createDV.isPending ? 'Creating...' : 'Create DataVolume'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>DataVolumes</CardTitle></CardHeader>
        <CardContent>
          {error && (
            <ErrorAlert message="CDI (Containerized Data Importer) is not installed in this cluster. DataVolumes are unavailable." />
          )}

          {isLoading ? (
            <TableSkeleton rows={4} cols={5} />
          ) : !volumes?.length ? (
            <EmptyState
              icon={<HardDrive className="h-8 w-8" />}
              title="No DataVolumes"
              description="Create a DataVolume to provision persistent storage."
            />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Namespace</TableHead>
                    <TableHead>Phase</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Age</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {volumes.map((dv) => (
                    <TableRow key={dv.metadata.name}>
                      <TableCell className="font-medium text-sm font-mono">{dv.metadata.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{dv.metadata.namespace}</TableCell>
                      <TableCell>
                        <Badge variant={phaseVariant(dv.status?.phase)} className="text-xs">
                          {dv.status?.phase ?? 'Unknown'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {dv.spec?.storage?.resources?.requests?.storage ?? '—'}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatAge(dv.metadata.creationTimestamp)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(dv.metadata.name)}
                        >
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
        title={`Delete DataVolume "${deleteTarget ?? ''}"?`}
        description="This will permanently delete the DataVolume and its data."
        actionLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) deleteDV.mutate(deleteTarget, { onSuccess: () => setDeleteTarget(null) })
        }}
        loading={deleteDV.isPending}
      />
    </div>
  )
}
