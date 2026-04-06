import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { sshKeysApi } from '@/api/sshKeys'
import { sshKeyKeys } from '@/lib/queryClient'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'
import type { AddSSHKeyRequest } from '@/types/sshKey'

export function useSSHKeys() {
  return useQuery({
    queryKey: sshKeyKeys.all(),
    queryFn: sshKeysApi.list,
  })
}

export function useAddSSHKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: AddSSHKeyRequest) => sshKeysApi.add(body),
    onSuccess: (_, vars) => {
      toast.success(`SSH key "${vars.name}" added`)
      qc.invalidateQueries({ queryKey: sshKeyKeys.all() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}

export function useDeleteSSHKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => sshKeysApi.delete(id),
    onSuccess: () => {
      toast.success('SSH key deleted')
      qc.invalidateQueries({ queryKey: sshKeyKeys.all() })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })
}
