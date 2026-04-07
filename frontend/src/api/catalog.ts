import { apiClient } from './client'
import type { Distro } from '@/types/catalog'

interface RawDistroVersion {
  tag?: string
  version?: string
  imageUrl: string
  latest?: boolean
  isLatest?: boolean
}

interface RawDistro {
  name: string
  displayName: string
  family: string
  defaultUser: string
  minDiskGb: number
  versions: RawDistroVersion[]
}

const mapDistro = (distro: RawDistro): Distro => ({
  ...distro,
  versions: distro.versions.map((version) => ({
    version: version.version ?? version.tag ?? '',
    imageUrl: version.imageUrl,
    isLatest: version.isLatest ?? Boolean(version.latest),
  })),
})

export const catalogApi = {
  listDistros: () =>
    apiClient.get<RawDistro[]>('/catalog/distros').then((r) => r.data.map(mapDistro)),

  getDistro: (name: string) =>
    apiClient.get<RawDistro>(`/catalog/distros/${name}`).then((r) => mapDistro(r.data)),
}
