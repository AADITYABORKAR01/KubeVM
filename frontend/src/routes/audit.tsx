import { useMemo, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'
import { Input } from '@/components/ui/input'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TableSkeleton } from '@/components/shared/LoadingSkeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import { PaginationBar } from '@/components/shared/PaginationBar'
import { useAuditLog } from '@/hooks/queries/useAudit'
import { formatDate, truncate } from '@/lib/formatters'
import { ClipboardList } from 'lucide-react'
import { getErrorMessage } from '@/api/client'

export const Route = createFileRoute('/audit')({
  component: AuditPage,
})

function AuditPage() {
  const [vmName, setVmName] = useState('')
  const [action, setAction] = useState('')
  const [status, setStatus] = useState<'all' | 'success' | 'error'>('all')
  const [limit, setLimit] = useState(20)
  const [offset, setOffset] = useState(0)

  const filters = useMemo(() => ({
    vm_name: vmName.trim() || undefined,
    action: action.trim() || undefined,
    status: status === 'all' ? undefined : status,
    limit,
    offset,
  }), [vmName, action, status, limit, offset])

  const { data, isLoading, error } = useAuditLog(filters)
  const hasMore = (data?.length ?? 0) === limit

  const nextPage = () => setOffset((v) => v + limit)
  const prevPage = () => setOffset((v) => Math.max(0, v - limit))

  const statusClass = (value: string) => {
    if (value === 'success') return 'bg-emerald-500/10 text-emerald-700 border-emerald-200'
    if (value === 'error') return 'bg-red-500/10 text-red-700 border-red-200'
    return 'bg-muted text-muted-foreground border-border'
  }

  return (
    <div className="space-y-4">
      <TopBar title="Audit Log" description="All API operations" />

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="filter-vm">VM Name</Label>
              <Input
                id="filter-vm"
                placeholder="example-vm"
                value={vmName}
                onChange={(e) => {
                  setVmName(e.target.value)
                  setOffset(0)
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filter-action">Action</Label>
              <Input
                id="filter-action"
                placeholder="start, stop, migrate..."
                value={action}
                onChange={(e) => {
                  setAction(e.target.value)
                  setOffset(0)
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(value: 'all' | 'success' | 'error') => {
                  setStatus(value)
                  setOffset(0)
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Page Size</Label>
              <Select
                value={String(limit)}
                onValueChange={(value) => {
                  setLimit(Number(value))
                  setOffset(0)
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Entries</CardTitle>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-3">
              <ErrorAlert message={getErrorMessage(error)} />
            </div>
          )}

          {isLoading ? (
            <TableSkeleton rows={6} cols={5} />
          ) : !data?.length ? (
            <EmptyState
              icon={<ClipboardList className="h-8 w-8" />}
              title="No audit entries"
              description="No records found for current filters."
            />
          ) : (
            <>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>VM</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Payload</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="text-sm text-muted-foreground">{formatDate(entry.createdAt)}</TableCell>
                        <TableCell className="font-medium text-sm">{entry.vmName || '—'}</TableCell>
                        <TableCell className="text-sm">{entry.action}</TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs ${statusClass(entry.status)}`}>
                            {entry.status}
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground max-w-[420px]">
                          {truncate(entry.payload || '', 140) || '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <PaginationBar
                offset={offset}
                limit={limit}
                hasMore={hasMore}
                onPrev={prevPage}
                onNext={nextPage}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
