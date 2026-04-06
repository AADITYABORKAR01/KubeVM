import { formatDistanceToNow, format, parseISO } from 'date-fns'

export function formatMemory(value: string | undefined): string {
  if (!value) return '—'
  // Kubernetes quantity: "2Gi", "512Mi", "1024Ki"
  const match = value.match(/^(\d+(?:\.\d+)?)(Ki|Mi|Gi|Ti|K|M|G|T)?$/)
  if (!match) return value
  const num = parseFloat(match[1])
  const unit = match[2] ?? ''
  const map: Record<string, number> = { Ki: 1 / 1024, Mi: 1, Gi: 1024, Ti: 1024 * 1024, K: 1 / 1024, M: 1, G: 1024, T: 1024 * 1024 }
  const mb = num * (map[unit] ?? 1)
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GiB`
  return `${Math.round(mb)} MiB`
}

export function formatMemoryMb(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GiB`
  return `${mb} MiB`
}

export function formatAge(iso: string | undefined): string {
  if (!iso) return '—'
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true })
  } catch {
    return iso
  }
}

export function formatDate(iso: string | undefined): string {
  if (!iso) return '—'
  try {
    return format(parseISO(iso), 'MMM d, yyyy HH:mm')
  } catch {
    return iso
  }
}

export function formatCPU(cores: number | undefined): string {
  if (cores === undefined) return '—'
  return `${cores} vCPU${cores !== 1 ? 's' : ''}`
}

export function truncate(str: string, max: number): string {
  if (str.length <= max) return str
  return str.slice(0, max) + '…'
}
