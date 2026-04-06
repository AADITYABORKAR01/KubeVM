import { useMemo, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { TableSkeleton } from '@/components/shared/LoadingSkeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import { useAddSSHKey, useDeleteSSHKey, useSSHKeys } from '@/hooks/queries/useSSHKeys'
import { formatDate, truncate } from '@/lib/formatters'
import { KeyRound, Trash2 } from 'lucide-react'
import { getErrorMessage } from '@/api/client'

export const Route = createFileRoute('/ssh-keys')({
  component: SSHKeysPage,
})

function SSHKeysPage() {
  const { data: keys, isLoading, error } = useSSHKeys()
  const addKey = useAddSSHKey()
  const deleteKey = useDeleteSSHKey()

  const [name, setName] = useState('')
  const [publicKey, setPublicKey] = useState('')
  const [filter, setFilter] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

  const filteredKeys = useMemo(() => {
    const list = keys ?? []
    if (!filter.trim()) return list
    const q = filter.toLowerCase()
    return list.filter((item) => (
      item.name.toLowerCase().includes(q) || item.publicKey.toLowerCase().includes(q)
    ))
  }, [keys, filter])

  const handleAdd = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)

    const trimmedName = name.trim()
    const trimmedKey = publicKey.trim()

    if (!trimmedName) {
      setFormError('Key name is required.')
      return
    }
    if (!trimmedKey.startsWith('ssh-')) {
      setFormError('Public key must start with an ssh-* algorithm prefix.')
      return
    }

    addKey.mutate(
      { name: trimmedName, publicKey: trimmedKey },
      {
        onSuccess: () => {
          setName('')
          setPublicKey('')
        },
        onError: (err) => setFormError(getErrorMessage(err)),
      },
    )
  }

  const handleDelete = () => {
    if (!deleteTarget) return
    deleteKey.mutate(deleteTarget.id, {
      onSuccess: () => setDeleteTarget(null),
    })
  }

  return (
    <div className="space-y-4">
      <TopBar title="SSH Keys" description="Manage SSH public keys" />

      <Card>
        <CardHeader>
          <CardTitle>Add SSH Key</CardTitle>
        </CardHeader>
        <CardContent>
          {formError && (
            <div className="mb-4">
              <ErrorAlert message={formError} />
            </div>
          )}

          <form className="space-y-3" onSubmit={handleAdd}>
            <div className="space-y-1.5">
              <Label htmlFor="key-name">Name</Label>
              <Input
                id="key-name"
                placeholder="workstation-key"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="key-public">Public Key</Label>
              <Textarea
                id="key-public"
                rows={4}
                placeholder="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA... user@host"
                value={publicKey}
                onChange={(e) => setPublicKey(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={addKey.isPending}>
              {addKey.isPending ? 'Adding...' : 'Add SSH Key'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Saved Keys</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && <ErrorAlert message={getErrorMessage(error)} />}

          <Input
            placeholder="Filter by key name or content..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="max-w-md"
          />

          {isLoading ? (
            <TableSkeleton rows={4} cols={4} />
          ) : filteredKeys.length === 0 ? (
            <EmptyState
              icon={<KeyRound className="h-8 w-8" />}
              title={filter ? 'No SSH keys match the filter' : 'No SSH keys found'}
              description={
                filter
                  ? 'Try a different keyword.'
                  : 'Add your first public key to inject into VM provisioning.'
              }
            />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Public Key</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="w-[120px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKeys.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium text-sm">{item.name}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {truncate(item.publicKey, 90)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDate(item.createdAt)}</TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget({ id: item.id, name: item.name })}
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Delete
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
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={`Delete SSH key "${deleteTarget?.name ?? ''}"?`}
        description="This key will no longer be available for VM provisioning."
        actionLabel="Delete key"
        onConfirm={handleDelete}
        loading={deleteKey.isPending}
      />
    </div>
  )
}
