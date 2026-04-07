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
  versions: distro.versions.reduce<Distro['versions']>((acc, version) => {
    const normalizedVersion = version.version ?? version.tag
    if (!normalizedVersion) return acc
    acc.push({
      version: normalizedVersion,
      imageUrl: version.imageUrl,
      isLatest: version.isLatest ?? Boolean(version.latest),
    })
    return acc
  }, []),
})

export const catalogApi = {
  listDistros: () =>
    apiClient.get<RawDistro[]>('/catalog/distros').then((r) => r.data.map(mapDistro)),

  getDistro: (name: string) =>
    apiClient.get<RawDistro>(`/catalog/distros/${name}`).then((r) => mapDistro(r.data)),
}
