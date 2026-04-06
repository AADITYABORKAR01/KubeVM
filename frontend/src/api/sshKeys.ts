import { apiClient } from './client'
import type { SSHKey, AddSSHKeyRequest } from '@/types/sshKey'

export const sshKeysApi = {
  list: () =>
    apiClient.get<SSHKey[]>('/ssh-keys').then((r) => r.data),

  add: (body: AddSSHKeyRequest) =>
    apiClient.post<SSHKey>('/ssh-keys', body).then((r) => r.data),

  delete: (id: string) =>
    apiClient.delete(`/ssh-keys/${id}`),
}
