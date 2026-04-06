import { useMemo, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { TopBar } from '@/components/layout/TopBar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { TableSkeleton } from '@/components/shared/LoadingSkeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import { useAddSSHKey, useDeleteSSHKey, useSSHKeys } from '@/hooks/queries/useSSHKeys'
import { formatDate, truncate } from '@/lib/formatters'
import { sshKeySchema, type SSHKeyFormValues } from '@/lib/validation'
import { KeyRound, Trash2 } from 'lucide-react'
import { getErrorMessage } from '@/api/client'

export const Route = createFileRoute('/ssh-keys')({
  component: SSHKeysPage,
})

function SSHKeysPage() {
  const { data: keys, isLoading, error } = useSSHKeys()
  const addKey = useAddSSHKey()
  const deleteKey = useDeleteSSHKey()

  const [filter, setFilter] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

  const form = useForm<SSHKeyFormValues>({
    resolver: zodResolver(sshKeySchema),
    defaultValues: { name: '', publicKey: '' },
  })

  const filteredKeys = useMemo(() => {
    const list = keys ?? []
    if (!filter.trim()) return list
    const q = filter.toLowerCase()
    return list.filter((item) => (
      item.name.toLowerCase().includes(q) || item.publicKey.toLowerCase().includes(q)
    ))
  }, [keys, filter])

  const handleAdd = form.handleSubmit((data) => {
    addKey.mutate(
      { name: data.name, publicKey: data.publicKey },
      {
        onSuccess: () => form.reset(),
        onError: (err) =>
          form.setError('root', { message: getErrorMessage(err) }),
      },
    )
  })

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
          {form.formState.errors.root && (
            <div className="mb-4">
              <ErrorAlert message={form.formState.errors.root.message ?? 'An error occurred.'} />
            </div>
          )}

          <Form {...form}>
            <form className="space-y-3" onSubmit={handleAdd}>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="workstation-key" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="publicKey"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Public Key</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={4}
                        placeholder="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA... user@host"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" disabled={addKey.isPending}>
                {addKey.isPending ? 'Adding...' : 'Add SSH Key'}
              </Button>
            </form>
          </Form>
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
