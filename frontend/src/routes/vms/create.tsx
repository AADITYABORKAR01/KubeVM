import { useMemo, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useCreateVM } from '@/hooks/queries/useVMs'
import { useDistros } from '@/hooks/queries/useDistros'
import { useSSHKeys } from '@/hooks/queries/useSSHKeys'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import { getErrorMessage } from '@/api/client'
import type { CreateVMRequest } from '@/types/vm'

export const Route = createFileRoute('/vms/create')({
  component: CreateVM,
})

function CreateVM() {
  const navigate = useNavigate()
  const createVM = useCreateVM()
  const { data: distros, isLoading: loadingDistros, error: distrosError } = useDistros()
  const { data: sshKeys } = useSSHKeys()

  const [name, setName] = useState('')
  const [namespace, setNamespace] = useState('default')
  const [distro, setDistro] = useState('')
  const [version, setVersion] = useState('')
  const [cpuCores, setCpuCores] = useState('2')
  const [memoryMb, setMemoryMb] = useState('2048')
  const [diskGb, setDiskGb] = useState('20')
  const [sshKeyId, setSshKeyId] = useState('none')
  const [labelsText, setLabelsText] = useState('')
  const [annotationsText, setAnnotationsText] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const selectedDistro = useMemo(
    () => distros?.find((item) => item.name === distro),
    [distros, distro],
  )

  const selectedVersion = version || selectedDistro?.versions.find((v) => v.isLatest)?.version || ''

  const isNameValid = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/.test(name) && name.length <= 63

  const parseMetadataMap = (raw: string, label: string): Record<string, string> | undefined => {
    const trimmed = raw.trim()
    if (!trimmed) return undefined

    const result: Record<string, string> = {}
    const lines = trimmed.split('\n').map((line) => line.trim()).filter(Boolean)

    for (const line of lines) {
      const sep = line.indexOf('=')
      if (sep <= 0 || sep === line.length - 1) {
        throw new Error(`${label} must be one key=value pair per line.`)
      }
      const key = line.slice(0, sep).trim()
      const value = line.slice(sep + 1).trim()
      if (!key || !value) {
        throw new Error(`${label} contains an empty key or value.`)
      }
      result[key] = value
    }

    return result
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)

    const parsedCpu = Number(cpuCores)
    const parsedMemory = Number(memoryMb)
    const parsedDisk = Number(diskGb)

    if (!name || !isNameValid) {
      setFormError('VM name must be DNS-1123 compatible (lowercase letters, numbers, hyphens).')
      return
    }
    if (!distro) {
      setFormError('Please select a distro.')
      return
    }
    if (!Number.isInteger(parsedCpu) || parsedCpu < 1 || parsedCpu > 128) {
      setFormError('CPU cores must be an integer between 1 and 128.')
      return
    }
    if (!Number.isInteger(parsedMemory) || parsedMemory < 256) {
      setFormError('Memory must be an integer of at least 256 MiB.')
      return
    }
    if (!Number.isInteger(parsedDisk) || parsedDisk < (selectedDistro?.minDiskGb ?? 1)) {
      setFormError(`Disk must be at least ${selectedDistro?.minDiskGb ?? 1} GiB for the selected distro.`)
      return
    }

    let labels: Record<string, string> | undefined
    let annotations: Record<string, string> | undefined

    try {
      labels = parseMetadataMap(labelsText, 'Labels')
      annotations = parseMetadataMap(annotationsText, 'Annotations')
    } catch (error) {
      setFormError(getErrorMessage(error))
      return
    }

    const body: CreateVMRequest = {
      name,
      namespace: namespace || undefined,
      distro,
      version: selectedVersion || undefined,
      cpuCores: parsedCpu,
      memoryMb: parsedMemory,
      diskGb: parsedDisk,
      sshKeyId: sshKeyId === 'none' ? undefined : sshKeyId,
      labels,
      annotations,
    }

    createVM.mutate(body, {
      onSuccess: (vm) => {
        navigate({ to: '/vms/$name', params: { name: vm.metadata.name } })
      },
      onError: (error) => setFormError(getErrorMessage(error)),
    })
  }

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
          {formError && (
            <div className="mb-4">
              <ErrorAlert message={formError} />
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="vm-name">VM Name</Label>
                <Input
                  id="vm-name"
                  placeholder="example-vm"
                  value={name}
                  onChange={(e) => setName(e.target.value.trim())}
                />
                <p className="text-xs text-muted-foreground">DNS-1123 name, max 63 chars.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vm-namespace">Namespace</Label>
                <Input
                  id="vm-namespace"
                  placeholder="default"
                  value={namespace}
                  onChange={(e) => setNamespace(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Distro</Label>
                <Select
                  value={distro}
                  onValueChange={(value) => {
                    setDistro(value)
                    const chosen = distros?.find((item) => item.name === value)
                    setVersion(chosen?.versions.find((v) => v.isLatest)?.version ?? '')
                  }}
                  disabled={loadingDistros || !distros?.length}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={loadingDistros ? 'Loading distros...' : 'Select distro'} />
                  </SelectTrigger>
                  <SelectContent>
                    {(distros ?? []).map((item) => (
                      <SelectItem key={item.name} value={item.name}>
                        {item.displayName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Version</Label>
                <Select
                  value={selectedVersion}
                  onValueChange={setVersion}
                  disabled={!selectedDistro}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select version" />
                  </SelectTrigger>
                  <SelectContent>
                    {(selectedDistro?.versions ?? []).map((v) => (
                      <SelectItem key={v.version} value={v.version}>
                        {v.version}{v.isLatest ? ' (latest)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vm-cpu">CPU Cores</Label>
                <Input
                  id="vm-cpu"
                  type="number"
                  min={1}
                  max={128}
                  value={cpuCores}
                  onChange={(e) => setCpuCores(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vm-memory">Memory (MiB)</Label>
                <Input
                  id="vm-memory"
                  type="number"
                  min={256}
                  value={memoryMb}
                  onChange={(e) => setMemoryMb(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vm-disk">Disk (GiB)</Label>
                <Input
                  id="vm-disk"
                  type="number"
                  min={selectedDistro?.minDiskGb ?? 1}
                  value={diskGb}
                  onChange={(e) => setDiskGb(e.target.value)}
                />
                {selectedDistro?.minDiskGb ? (
                  <p className="text-xs text-muted-foreground">Minimum for distro: {selectedDistro.minDiskGb} GiB</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label>SSH Key (Optional)</Label>
                <Select value={sshKeyId} onValueChange={setSshKeyId}>
                  <SelectTrigger>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {(sshKeys ?? []).map((key) => (
                      <SelectItem key={key.id} value={key.id}>
                        {key.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vm-labels">Labels (Optional)</Label>
              <Textarea
                id="vm-labels"
                value={labelsText}
                onChange={(e) => setLabelsText(e.target.value)}
                placeholder={'env=dev\nteam=platform'}
                rows={3}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vm-annotations">Annotations (Optional)</Label>
              <Textarea
                id="vm-annotations"
                value={annotationsText}
                onChange={(e) => setAnnotationsText(e.target.value)}
                placeholder={'owner=infra\npurpose=test'}
                rows={3}
              />
            </div>

            <div className="flex items-center gap-2">
              <Button type="submit" disabled={createVM.isPending || loadingDistros}>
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
        </CardContent>
      </Card>
    </div>
  )
}
