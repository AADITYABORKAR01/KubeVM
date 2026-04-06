import { useState, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { VMStatusBadge } from '@/components/shared/VMStatusBadge'
import { VMPowerActions } from './VMPowerActions'
import { TableSkeleton } from '@/components/shared/LoadingSkeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { formatAge, formatCPU, formatMemory } from '@/lib/formatters'
import { getVMStatus } from '@/types/vm'
import type { VirtualMachine } from '@/types/vm'
import { Server } from 'lucide-react'

interface VMTableProps {
  vms: VirtualMachine[] | undefined
  isLoading: boolean
}

export function VMTable({ vms, isLoading }: VMTableProps) {
  const [filter, setFilter] = useState('')

  const filtered = useMemo(() => {
    if (!vms) return []
    const q = filter.toLowerCase()
    return vms.filter(
      (v) =>
        v.metadata.name.toLowerCase().includes(q) ||
        getVMStatus(v).toLowerCase().includes(q)
    )
  }, [vms, filter])

  if (isLoading) return <TableSkeleton rows={5} cols={6} />

  return (
    <div className="space-y-3">
      <Input
        placeholder="Filter by name or status…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="max-w-xs h-8 text-sm"
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Server className="h-8 w-8" />}
          title={filter ? 'No VMs match filter' : 'No virtual machines'}
          description={filter ? 'Try a different search term.' : 'Create your first VM to get started.'}
        />
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>CPU</TableHead>
                <TableHead>Memory</TableHead>
                <TableHead>Namespace</TableHead>
                <TableHead>Age</TableHead>
                <TableHead className="w-[120px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((vm) => (
                <TableRow key={vm.metadata.name} className="hover:bg-muted/40 cursor-pointer">
                  <TableCell>
                    <Link
                      to="/vms/$name"
                      params={{ name: vm.metadata.name }}
                      className="font-medium text-sm hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {vm.metadata.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <VMStatusBadge status={getVMStatus(vm)} />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatCPU(vm.spec.template?.spec?.domain?.cpu?.cores)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatMemory(vm.spec.template?.spec?.domain?.resources?.requests?.memory)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {vm.metadata.namespace}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatAge(vm.metadata.creationTimestamp)}
                  </TableCell>
                  <TableCell>
                    <VMPowerActions vm={vm} compact />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
