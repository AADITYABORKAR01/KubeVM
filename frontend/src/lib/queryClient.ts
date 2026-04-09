import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
})

// Query key factories
export const vmKeys = {
  all:       ()     => ['vms'] as const,
  list:      ()     => ['vms', 'list'] as const,
  detail:    (n: string) => ['vms', 'detail', n] as const,
  cpu:       (n: string) => ['vms', 'detail', n, 'cpu'] as const,
  memory:    (n: string) => ['vms', 'detail', n, 'memory'] as const,
  migration: (n: string) => ['vms', 'detail', n, 'migration'] as const,
  volumes:   (n: string) => ['vms', 'detail', n, 'volumes'] as const,
  snapshots: (n: string) => ['vms', 'detail', n, 'snapshots'] as const,
  interfaces:(n: string) => ['vms', 'detail', n, 'interfaces'] as const,
}

export const adminKeys = {
  health:            () => ['admin', 'health'] as const,
  components:        () => ['admin', 'components'] as const,
  probes:            () => ['admin', 'probes'] as const,
  nodes:             () => ['admin', 'nodes'] as const,
  featureGates:      () => ['admin', 'featuregates'] as const,
  ksm:               () => ['admin', 'ksm'] as const,
  migrationPolicies: () => ['admin', 'migration-policies'] as const,
}

export const networkKeys = {
  dns:      () => ['network', 'dns'] as const,
  policies: () => ['network', 'policies'] as const,
  services: () => ['network', 'services'] as const,
}

export const storageKeys = {
  dataVolumes:    () => ['storage', 'cdi', 'datavolumes'] as const,
  progress:       (n: string) => ['storage', 'cdi', 'datavolumes', n, 'progress'] as const,
  availablePVs:   () => ['storage', 'k8s', 'pvs'] as const,
  storageClasses: () => ['storage', 'k8s', 'storageclasses'] as const,
}

export const catalogKeys  = { all: () => ['catalog', 'distros'] as const }
export const sshKeyKeys   = { all: () => ['ssh-keys'] as const }
export const auditKeys    = { list: (f: object) => ['audit', f] as const }
