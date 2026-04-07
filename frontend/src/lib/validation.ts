import { z } from 'zod'

/** DNS-1123 compatible name pattern (Kubernetes naming convention). */
export const DNS_1123_REGEX = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/

/** Validation schema for adding an SSH public key. */
export const sshKeySchema = z.object({
  name: z.string().min(1, 'Key name is required.'),
  publicKey: z
    .string()
    .min(1, 'Public key is required.')
    .regex(/^ssh-/, 'Public key must start with an ssh-* algorithm prefix.'),
})

export type SSHKeyFormValues = z.infer<typeof sshKeySchema>

/** Validation schema for creating a virtual machine. */
export const createVMSchema = z.object({
  name: z
    .string()
    .min(1, 'VM name is required.')
    .max(63, 'VM name must be at most 63 characters.')
    .regex(
      DNS_1123_REGEX,
      'VM name must be DNS-1123 compatible (lowercase letters, numbers, hyphens).',
    ),
  namespace: z.string().min(1, 'Namespace is required.'),
  distro: z.string().min(1, 'Please select a distro.'),
  version: z.string().optional(),
  cpuCores: z
    .number({ error: 'CPU cores must be a number.' })
    .int('CPU cores must be an integer.')
    .min(1, 'CPU cores must be at least 1.')
    .max(128, 'CPU cores must be at most 128.'),
  memoryMb: z
    .number({ error: 'Memory must be a number.' })
    .int('Memory must be an integer.')
    .min(256, 'Memory must be at least 256 MiB.'),
  diskGb: z
    .number({ error: 'Disk size must be a number.' })
    .int('Disk size must be an integer.')
    .min(1, 'Disk must be at least 1 GiB.'),
  sshKeyId: z.string().optional(),
  vmUsername: z
    .string()
    .min(1, 'Username is required.')
    .max(32, 'Username must be at most 32 characters.')
    .regex(/^[a-z_][a-z0-9_-]*$/, 'Must be a valid Linux username (lowercase, no spaces).'),
  vmPassword: z.string().min(6, 'Password must be at least 6 characters.'),
  labelsText: z.string().optional(),
  annotationsText: z.string().optional(),
})

export type CreateVMFormValues = z.infer<typeof createVMSchema>

/**
 * Parse a multiline key=value text block into a Record.
 * Returns undefined for empty or absent input. Throws a descriptive error on malformed lines.
 */
export const parseMetadataMap = (
  raw: string | undefined,
  label: string,
): Record<string, string> | undefined => {
  const trimmed = raw?.trim()
  if (!trimmed) return undefined

  const result: Record<string, string> = {}
  const lines = trimmed.split('\n').map((line) => line.trim()).filter(Boolean)

  for (const line of lines) {
    const sep = line.indexOf('=')
    if (sep <= 0 || sep === line.length - 1) {
      throw new Error(`${label} must be one key=value pair per line.`)
    }
    const key = line.slice(0, sep).trim()
    const value = line.slice(sep + 1).trim()
    if (!key || !value) {
      throw new Error(`${label} contains an empty key or value.`)
    }
    result[key] = value
  }

  return result
}
