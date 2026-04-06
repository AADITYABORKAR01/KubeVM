export interface DistroVersion {
  version: string
  imageUrl: string
  isLatest: boolean
}

export interface Distro {
  name: string
  displayName: string
  family: string
  defaultUser: string
  minDiskGb: number
  versions: DistroVersion[]
}
