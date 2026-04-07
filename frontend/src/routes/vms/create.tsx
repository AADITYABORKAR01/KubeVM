import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { TopBar } from '@/components/layout/TopBar'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { useCreateVM } from '@/hooks/queries/useVMs'
import { useDistros } from '@/hooks/queries/useDistros'
import { useNamespaces } from '@/hooks/queries/useNamespaces'
import { useSSHKeys } from '@/hooks/queries/useSSHKeys'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import { getErrorMessage } from '@/api/client'
import { createVMSchema, parseMetadataMap, type CreateVMFormValues } from '@/lib/validation'
import type { CreateVMRequest } from '@/types/vm'

export const Route = createFileRoute('/vms/create')({
  component: CreateVM,
})

function CreateVM() {
  const navigate = useNavigate()
  const createVM = useCreateVM()
  const { data: distros, isLoading: loadingDistros, error: distrosError } = useDistros()
  const {
    data: namespaces,
    isLoading: loadingNamespaces,
    error: namespacesError,
  } = useNamespaces()
  const { data: sshKeys } = useSSHKeys()

  const form = useForm<CreateVMFormValues>({
    resolver: zodResolver(createVMSchema),
      defaultValues: {
        name: '',
        namespace: '',
      distro: '',
      version: '',
      cpuCores: 2,
      memoryMb: 2048,
      diskGb: 20,
      sshKeyId: 'none',
      vmUsername: '',
      vmPassword: '',
      labelsText: '',
      annotationsText: '',
    },
  })

  const watchedDistro = useWatch({ control: form.control, name: 'distro', defaultValue: '' })
  const watchedNamespace = useWatch({ control: form.control, name: 'namespace', defaultValue: '' })

  const selectedDistro = distros?.find((item) => item.name === watchedDistro)
  const hasNamespaceOptions = (namespaces?.length ?? 0) > 0
  const hasVersionOptions = (selectedDistro?.versions.length ?? 0) > 0

  useEffect(() => {
    if (!hasNamespaceOptions || !namespaces) return
    if (watchedNamespace && namespaces.includes(watchedNamespace)) return
    form.setValue('namespace', namespaces.includes('default') ? 'default' : namespaces[0])
  }, [form, hasNamespaceOptions, namespaces, watchedNamespace])

  const handleSubmit = form.handleSubmit((data) => {
    // Dynamic disk minimum validation based on selected distro
    const minDisk = selectedDistro?.minDiskGb ?? 1
    if (data.diskGb < minDisk) {
      form.setError('diskGb', {
        message: `Disk must be at least ${minDisk} GiB for the selected distro.`,
      })
      return
    }

    // Parse optional metadata fields
    let labels: Record<string, string> | undefined
    let annotations: Record<string, string> | undefined
    try {
      labels = parseMetadataMap(data.labelsText, 'Labels')
      annotations = parseMetadataMap(data.annotationsText, 'Annotations')
    } catch (err) {
      form.setError('root', { message: getErrorMessage(err) })
      return
    }

    const selectedVersion =
      data.version ||
      selectedDistro?.versions.find((v) => v.isLatest)?.version ||
      ''

    const body: CreateVMRequest = {
      name: data.name,
      namespace: data.namespace || undefined,
      distro: data.distro,
      version: selectedVersion || undefined,
      cpuCores: data.cpuCores,
      memoryMb: data.memoryMb,
      diskGb: data.diskGb,
      sshKeyId: data.sshKeyId === 'none' ? undefined : data.sshKeyId,
      vmUsername: data.vmUsername,
      vmPassword: data.vmPassword,
      labels,
      annotations,
    }

    createVM.mutate(body, {
      onSuccess: (vm) => {
        navigate({ to: '/vms/$name', params: { name: vm.metadata.name } })
      },
      onError: (error) => form.setError('root', { message: getErrorMessage(error) }),
    })
  })

  return (
    <div>
      <TopBar
        title="Create Virtual Machine"
        description="Provision a new VM from distro catalog defaults."
      />

      <Card>
        <CardHeader>
          <CardTitle>VM Configuration</CardTitle>
          <CardDescription>All required fields must be valid before submission.</CardDescription>
        </CardHeader>
        <CardContent>
          {distrosError && (
            <div className="mb-4">
              <ErrorAlert message={getErrorMessage(distrosError)} />
            </div>
          )}
          {form.formState.errors.root && (
            <div className="mb-4">
              <ErrorAlert message={form.formState.errors.root.message ?? 'An error occurred.'} />
            </div>
          )}

          <Form {...form}>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>VM Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="example-vm"
                          {...field}
                          onChange={(e) => field.onChange(e.target.value.trim())}
                        />
                      </FormControl>
                      <FormDescription>DNS-1123 name, max 63 chars.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="namespace"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Namespace</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={loadingNamespaces || !hasNamespaceOptions}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                loadingNamespaces
                                  ? 'Loading namespaces...'
                                  : namespacesError
                                    ? 'Failed to load namespaces'
                                    : 'Select namespace'
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {(namespaces ?? []).map((namespace) => (
                            <SelectItem key={namespace} value={namespace}>
                              {namespace}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {namespacesError ? (
                        <FormDescription className="text-destructive">
                          {getErrorMessage(namespacesError)}
                        </FormDescription>
                      ) : null}
                      {!loadingNamespaces && !hasNamespaceOptions ? (
                        <FormDescription>No namespaces available.</FormDescription>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="distro"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Distro</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          field.onChange(value)
                          const chosen = distros?.find((item) => item.name === value)
                          form.setValue(
                            'version',
                            chosen?.versions.find((v) => v.isLatest)?.version ?? '',
                          )
                        }}
                        disabled={loadingDistros || !distros?.length}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={loadingDistros ? 'Loading distros...' : 'Select distro'}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {(distros ?? []).map((item) => (
                            <SelectItem key={item.name} value={item.name}>
                              {item.displayName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="version"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Version</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={loadingDistros || !selectedDistro || !hasVersionOptions}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                loadingDistros
                                  ? 'Loading versions...'
                                  : distrosError
                                    ? 'Failed to load versions'
                                    : !selectedDistro
                                      ? 'Select distro first'
                                      : 'Select version'
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {(selectedDistro?.versions ?? []).map((v) => (
                            <SelectItem key={v.version} value={v.version}>
                              {v.version}{v.isLatest ? ' (latest)' : ''}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {distrosError ? (
                        <FormDescription className="text-destructive">
                          {getErrorMessage(distrosError)}
                        </FormDescription>
                      ) : null}
                      {selectedDistro && !hasVersionOptions ? (
                        <FormDescription>No versions available for selected distro.</FormDescription>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="cpuCores"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CPU Cores</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          max={128}
                          {...field}
                          onChange={(e) => field.onChange(e.target.valueAsNumber)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="memoryMb"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Memory (MiB)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={256}
                          {...field}
                          onChange={(e) => field.onChange(e.target.valueAsNumber)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="diskGb"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Disk (GiB)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={selectedDistro?.minDiskGb ?? 1}
                          {...field}
                          onChange={(e) => field.onChange(e.target.valueAsNumber)}
                        />
                      </FormControl>
                      {selectedDistro?.minDiskGb ? (
                        <FormDescription>
                          Minimum for distro: {selectedDistro.minDiskGb} GiB
                        </FormDescription>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="sshKeyId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>SSH Key (Optional)</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="None" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {(sshKeys ?? []).map((key) => (
                            <SelectItem key={key.id} value={key.id}>
                              {key.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="vmUsername"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>VM Username</FormLabel>
                      <FormControl>
                        <Input placeholder="ubuntu" {...field} />
                      </FormControl>
                      <FormDescription>Linux user created inside the VM.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="vmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>VM Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="••••••" {...field} />
                      </FormControl>
                      <FormDescription>Used for SSH password and root login.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="labelsText"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Labels (Optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={'env=dev\nteam=platform'}
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="annotationsText"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Annotations (Optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={'owner=infra\npurpose=test'}
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  disabled={
                    createVM.isPending ||
                    loadingDistros ||
                    loadingNamespaces ||
                    !hasNamespaceOptions ||
                    !watchedNamespace
                  }
                >
                  {createVM.isPending ? 'Creating...' : 'Create VM'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate({ to: '/vms' })}
                  disabled={createVM.isPending}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  )
}
