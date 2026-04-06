import { apiClient } from './client'
import type { Distro } from '@/types/catalog'

export const catalogApi = {
  listDistros: () =>
    apiClient.get<Distro[]>('/catalog/distros').then((r) => r.data),

  getDistro: (name: string) =>
    apiClient.get<Distro>(`/catalog/distros/${name}`).then((r) => r.data),
}
