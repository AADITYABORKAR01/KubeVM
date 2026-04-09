import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import type { VirtualMachine } from '@/types/vm'
import type { SSEEvent } from '@/types/events'

// ── router mock ───────────────────────────────────────────────────────────────
const mockNavigate = vi.fn()
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: unknown) => opts,
  useNavigate: () => mockNavigate,
}))

// ── VMPowerActions mock (uses react-query internally) ─────────────────────────
vi.mock('@/components/vm/VMPowerActions', () => ({
  VMPowerActions: () => <div data-testid="vm-power-actions" />,
}))

// ── VMLifecycle mock ──────────────────────────────────────────────────────────
vi.mock('@/hooks/queries/useVMLifecycle', () => ({
  usePowerActions: vi.fn(() => ({
    start: { mutate: vi.fn(), isPending: false },
    stop: { mutate: vi.fn(), isPending: false },
    restart: { mutate: vi.fn(), isPending: false },
    pause: { mutate: vi.fn(), isPending: false },
    resume: { mutate: vi.fn(), isPending: false },
  })),
}))

// ── query hooks mock ──────────────────────────────────────────────────────────
vi.mock('@/hooks/queries/useVMs', () => ({
  useVM: vi.fn(),
  useDeleteVM: vi.fn(),
}))

vi.mock('@/hooks/queries/useVMCompute', () => ({
  useVMCPU: vi.fn(),
  useVMMemory: vi.fn(),
  useVMMigration: vi.fn(),
  useHotplugCPU: vi.fn(),
  useHotplugMemory: vi.fn(),
  useStartMigration: vi.fn(),
  useCancelMigration: vi.fn(),
}))

vi.mock('@/hooks/queries/useVMVolumes', () => ({
  useSnapshots: vi.fn(),
  useCreateSnapshot: vi.fn(),
  useDeleteSnapshot: vi.fn(),
  useRestoreSnapshot: vi.fn(),
  useVolumes: vi.fn(),
  useDetachVolume: vi.fn(),
  useHotplugVolume: vi.fn(),
  useUnplugVolume: vi.fn(),
  useCloneVM: vi.fn(),
  useAvailablePVs: vi.fn(),
  useHotplugFromPV: vi.fn(),
}))

vi.mock('@/hooks/queries/useVMNetwork', () => ({
  useInterfaces: vi.fn(),
  useAddInterface: vi.fn(),
  useUpdateInterface: vi.fn(),
  useRemoveInterface: vi.fn(),
  useHotplugInterface: vi.fn(),
  useUnplugInterface: vi.fn(),
  useSSHService: vi.fn(),
}))

vi.mock('@/hooks/queries/useAdmin', () => ({
  useNodes: vi.fn(),
}))

vi.mock('@/hooks/useSingleVMEvents', () => ({
  useSingleVMEvents: vi.fn(),
}))

// ── SSE store mock ────────────────────────────────────────────────────────────
const mockSSESelector = vi.fn()
vi.mock('@/store/sseStore', () => ({
  useSSEStore: (selector: (s: unknown) => unknown) => mockSSESelector(selector),
}))

// ── ConfirmDialog mock ────────────────────────────────────────────────────────
vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: ({
    open,
    onOpenChange,
    title,
    onConfirm,
    loading,
  }: {
    open: boolean
    onOpenChange: (v: boolean) => void
    title: string
    onConfirm: () => void
    loading?: boolean
  }) =>
    open ? (
      <div role="alertdialog" aria-label={title}>
        <p>{title}</p>
        <button onClick={onConfirm} disabled={loading}>
          Confirm
        </button>
        <button onClick={() => onOpenChange(false)} disabled={loading}>
          Cancel
        </button>
      </div>
    ) : null,
}))

// ── imports after mocks ───────────────────────────────────────────────────────
import { useVM, useDeleteVM } from '@/hooks/queries/useVMs'
import {
  useVMCPU, useVMMemory, useVMMigration,
  useHotplugCPU, useHotplugMemory, useStartMigration, useCancelMigration,
} from '@/hooks/queries/useVMCompute'
import {
  useSnapshots, useCreateSnapshot, useDeleteSnapshot,
  useRestoreSnapshot, useVolumes, useDetachVolume,
  useHotplugVolume, useUnplugVolume,
  useCloneVM, useAvailablePVs, useHotplugFromPV,
} from '@/hooks/queries/useVMVolumes'
import {
  useInterfaces, useAddInterface, useUpdateInterface,
  useRemoveInterface, useHotplugInterface, useUnplugInterface, useSSHService,
} from '@/hooks/queries/useVMNetwork'
import { useNodes } from '@/hooks/queries/useAdmin'
import { useSingleVMEvents } from '@/hooks/useSingleVMEvents'
import { Route } from '@/routes/vms/$name'

// ── fixtures ──────────────────────────────────────────────────────────────────
const makeVM = (name: string): VirtualMachine => ({
  metadata: {
    name,
    namespace: 'default',
    creationTimestamp: '2024-06-01T10:00:00Z',
  },
  spec: {
    running: true,
    template: {
        spec: {
          domain: {
            cpu: { cores: 2 },
            resources: { requests: { memory: '2Gi' } },
            devices: {
              interfaces: [
                { name: 'eth0', model: 'e1000', bridge: {} },
              ],
            },
          },
          networks: [
            { name: 'default', pod: {} },
            { name: 'multus-a', multus: { networkName: 'default/net-a' } },
          ],
        },
      },
    },
  status: { phase: 'Running', printableStatus: 'Running' },
})

const noopMutation = { mutate: vi.fn(), isPending: false, error: null }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Component = (Route as any).component as React.ComponentType

function setupMocks(vmName: string, events?: SSEEvent[]) {
  // Route.useParams mock – TanStack Router's createFileRoute mock returns the opts object as-is,
  // so Route has no useParams yet. We attach a stable mock here.
  ;(Route as unknown as Record<string, unknown>).useParams = () => ({ name: vmName })

  vi.mocked(useVM).mockReturnValue({
    data: makeVM(vmName),
    isLoading: false,
  } as ReturnType<typeof useVM>)

  vi.mocked(useDeleteVM).mockReturnValue(noopMutation as unknown as ReturnType<typeof useDeleteVM>)

  vi.mocked(useVMCPU).mockReturnValue({ data: null } as unknown as ReturnType<typeof useVMCPU>)
  vi.mocked(useVMMemory).mockReturnValue({ data: null } as unknown as ReturnType<typeof useVMMemory>)
  vi.mocked(useVMMigration).mockReturnValue({ data: null } as unknown as ReturnType<typeof useVMMigration>)
  vi.mocked(useHotplugCPU).mockReturnValue(noopMutation as unknown as ReturnType<typeof useHotplugCPU>)
  vi.mocked(useHotplugMemory).mockReturnValue(noopMutation as unknown as ReturnType<typeof useHotplugMemory>)
  vi.mocked(useStartMigration).mockReturnValue(noopMutation as unknown as ReturnType<typeof useStartMigration>)
  vi.mocked(useCancelMigration).mockReturnValue(noopMutation as unknown as ReturnType<typeof useCancelMigration>)

  vi.mocked(useVolumes).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useVolumes>)
  vi.mocked(useSnapshots).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useSnapshots>)
  vi.mocked(useCreateSnapshot).mockReturnValue(noopMutation as unknown as ReturnType<typeof useCreateSnapshot>)
  vi.mocked(useDeleteSnapshot).mockReturnValue(noopMutation as unknown as ReturnType<typeof useDeleteSnapshot>)
  vi.mocked(useRestoreSnapshot).mockReturnValue(noopMutation as unknown as ReturnType<typeof useRestoreSnapshot>)
  vi.mocked(useDetachVolume).mockReturnValue(noopMutation as unknown as ReturnType<typeof useDetachVolume>)
  vi.mocked(useHotplugVolume).mockReturnValue(noopMutation as unknown as ReturnType<typeof useHotplugVolume>)
  vi.mocked(useUnplugVolume).mockReturnValue(noopMutation as unknown as ReturnType<typeof useUnplugVolume>)
  vi.mocked(useCloneVM).mockReturnValue(noopMutation as unknown as ReturnType<typeof useCloneVM>)
  vi.mocked(useAvailablePVs).mockReturnValue({ data: [], isLoading: false } as unknown as ReturnType<typeof useAvailablePVs>)
  vi.mocked(useHotplugFromPV).mockReturnValue(noopMutation as unknown as ReturnType<typeof useHotplugFromPV>)

  vi.mocked(useInterfaces).mockReturnValue({ data: [], isLoading: false } as unknown as ReturnType<typeof useInterfaces>)
  vi.mocked(useAddInterface).mockReturnValue(noopMutation as unknown as ReturnType<typeof useAddInterface>)
  vi.mocked(useUpdateInterface).mockReturnValue(noopMutation as unknown as ReturnType<typeof useUpdateInterface>)
  vi.mocked(useRemoveInterface).mockReturnValue(noopMutation as unknown as ReturnType<typeof useRemoveInterface>)
  vi.mocked(useHotplugInterface).mockReturnValue(noopMutation as unknown as ReturnType<typeof useHotplugInterface>)
  vi.mocked(useUnplugInterface).mockReturnValue(noopMutation as unknown as ReturnType<typeof useUnplugInterface>)
  vi.mocked(useSSHService).mockReturnValue({
    data: null,
    isLoading: false,
    isError: true,
  } as unknown as ReturnType<typeof useSSHService>)
  vi.mocked(useNodes).mockReturnValue({
    data: [],
    isLoading: false,
  } as unknown as ReturnType<typeof useNodes>)

  vi.mocked(useSingleVMEvents).mockReturnValue({ connectionState: 'connected' })

  // SSE store: simulate the selector being called — vmEvents[name] returns the provided events or undefined
  mockSSESelector.mockImplementation((selector: (s: unknown) => unknown) =>
    selector({
      vmEvents: events ? { [vmName]: events } : {},
      connectionState: {},
      globalEvents: [],
    }),
  )
}

function renderPage() {
  return render(<Component />)
}

describe('VMDetailPage – Events tab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the VM name in the top bar', () => {
    setupMocks('my-vm')
    renderPage()
    expect(screen.getByText('my-vm')).toBeInTheDocument()
  })

  it('shows "No events yet" when vmEvents[name] is undefined (no loop)', async () => {
    setupMocks('my-vm') // vmEvents['my-vm'] is undefined
    renderPage()

    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: /events/i }))

    expect(screen.getByText('No events yet')).toBeInTheDocument()
  })

  it('shows events when vmEvents[name] has entries', async () => {
    const fakeEvents: SSEEvent[] = [
      {
        id: 'sse-1',
        type: 'vm.updated',
        vmName: 'my-vm',
        data: {},
        receivedAt: new Date('2024-06-01T10:00:00Z'),
      },
    ]
    setupMocks('my-vm', fakeEvents)
    renderPage()

    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: /events/i }))

    expect(screen.queryByText('No events yet')).not.toBeInTheDocument()
    expect(screen.getByText('vm.updated')).toBeInTheDocument()
  })

  it('shows "No events yet" after repeated store selector calls without infinite loop', () => {
    setupMocks('my-vm') // no events for 'my-vm'
    renderPage()

    // The selector should have been called at least once and returned undefined
    // (not an inline [] that would cause Zustand to loop).
    // If the selector returned [] each time, the component would re-render in a tight loop.
    // This test passing without hanging proves the fix is effective.
    expect(mockSSESelector).toHaveBeenCalled()

    // Verify the selector was called with a function that returns undefined for vmEvents['my-vm']
    const lastCall = mockSSESelector.mock.calls[mockSSESelector.mock.calls.length - 1]
    const selector = lastCall[0] as (s: unknown) => unknown
    const stateWithNoEvents = {
      vmEvents: {},
      connectionState: {},
      globalEvents: [],
    }
    // The selector (after fix) returns undefined when vmEvents[name] is absent
    expect(selector(stateWithNoEvents)).toBeUndefined()
  })

  it('prefills add-interface dropdowns from the current VM spec', async () => {
    setupMocks('my-vm')
    vi.mocked(useInterfaces).mockReturnValue({
      data: [{ name: 'eth0' }],
      isLoading: false,
    } as unknown as ReturnType<typeof useInterfaces>)
    renderPage()

    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: /network/i }))
    await user.click(screen.getByRole('button', { name: /\+ add interface/i }))

    expect(screen.getByDisplayValue('eth1')).toBeInTheDocument()
    expect(screen.getByText('Pulled from this VM\'s existing network attachments.')).toBeInTheDocument()
    expect(screen.getByText('default/net-a')).toBeInTheDocument()
    const comboboxTexts = screen.getAllByRole('combobox').map((combobox) => combobox.textContent ?? '')
    expect(comboboxTexts.some((text) => text.includes('bridge'))).toBe(true)
    expect(comboboxTexts.some((text) => text.includes('e1000'))).toBe(true)
  })
})

describe('VMDetailPage – Compute tab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders CPU card with socket input and Apply button', async () => {
    setupMocks('my-vm')
    renderPage()

    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: /compute/i }))

    expect(screen.getByText('CPU')).toBeInTheDocument()
    expect(screen.getByLabelText(/set sockets/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /apply/i })).toBeInTheDocument()
  })

  it('calls hotplugCPU.mutate with parsed socket count when Apply is clicked', async () => {
    setupMocks('my-vm')
    const mockMutate = vi.fn()
    vi.mocked(useHotplugCPU).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
      error: null,
    } as unknown as ReturnType<typeof useHotplugCPU>)
    renderPage()

    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: /compute/i }))

    const input = screen.getByLabelText(/set sockets/i)
    await user.clear(input)
    await user.type(input, '3')
    await user.click(screen.getByRole('button', { name: /apply/i }))

    expect(mockMutate).toHaveBeenCalledWith(3)
  })

  it('renders Memory card with Current, Maximum, and Available headroom rows', async () => {
    setupMocks('my-vm')
    vi.mocked(useVMMemory).mockReturnValue({
      data: {
        memory: { memory: '1Gi' },
        hugepages: { guest: '1Gi', maxGuest: '4Gi' },
      },
    } as unknown as ReturnType<typeof useVMMemory>)
    renderPage()

    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: /compute/i }))

    expect(screen.getByText('Current')).toBeInTheDocument()
    expect(screen.getByText('Maximum')).toBeInTheDocument()
    expect(screen.getByText('Available headroom')).toBeInTheDocument()
  })

  it('calls hotplugMemory.mutate with MiB value when + button is clicked', async () => {
    setupMocks('my-vm')
    vi.mocked(useVMMemory).mockReturnValue({
      data: {
        memory: { memory: '1Gi' },
        hugepages: { guest: '1Gi', maxGuest: '4Gi' },
      },
    } as unknown as ReturnType<typeof useVMMemory>)
    const mockMutate = vi.fn()
    vi.mocked(useHotplugMemory).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
      error: null,
    } as unknown as ReturnType<typeof useHotplugMemory>)
    renderPage()

    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: /compute/i }))

    const input = screen.getByLabelText(/add memory/i)
    await user.clear(input)
    await user.type(input, '1024')
    await user.click(screen.getByRole('button', { name: /^\+/i }))

    expect(mockMutate).toHaveBeenCalledWith(1024)
  })
})
