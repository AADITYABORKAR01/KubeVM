import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import type { Distro } from '@/types/catalog'
import type { VirtualMachine } from '@/types/vm'
import type { SSHKey } from '@/types/sshKey'

// ── router mock ──────────────────────────────────────────────────────────────
const mockNavigate = vi.hoisted(() => vi.fn())

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: unknown) => opts,
  useNavigate: () => mockNavigate,
}))

// ── hook mocks ───────────────────────────────────────────────────────────────
vi.mock('@/hooks/queries/useVMs', () => ({ useCreateVM: vi.fn() }))
vi.mock('@/hooks/queries/useDistros', () => ({ useDistros: vi.fn() }))
vi.mock('@/hooks/queries/useNamespaces', () => ({ useNamespaces: vi.fn() }))
vi.mock('@/hooks/queries/useSSHKeys', () => ({ useSSHKeys: vi.fn() }))

// ── Radix Select → native <select> ───────────────────────────────────────────
vi.mock('@/components/ui/select', () => ({
  Select: ({
    children,
    value,
    onValueChange,
    disabled,
  }: {
    children: React.ReactNode
    value?: string
    onValueChange?: (v: string) => void
    disabled?: boolean
  }) => (
    <select
      value={value ?? ''}
      onChange={(e) => onValueChange?.(e.target.value)}
      disabled={disabled}
    >
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}))

// ── imports after mocks ───────────────────────────────────────────────────────
import { useCreateVM } from '@/hooks/queries/useVMs'
import { useDistros } from '@/hooks/queries/useDistros'
import { useNamespaces } from '@/hooks/queries/useNamespaces'
import { useSSHKeys } from '@/hooks/queries/useSSHKeys'
import { Route } from '@/routes/vms/create'

// ── fixtures ──────────────────────────────────────────────────────────────────
const mockDistro: Distro = {
  name: 'ubuntu',
  displayName: 'Ubuntu',
  family: 'ubuntu',
  defaultUser: 'ubuntu',
  minDiskGb: 10,
  versions: [
    { version: '22.04', imageUrl: 'docker.io/ubuntu:22.04', isLatest: true },
    { version: '20.04', imageUrl: 'docker.io/ubuntu:20.04', isLatest: false },
  ],
}

const mockVM: VirtualMachine = {
  metadata: { name: 'my-vm', namespace: 'default' },
  spec: { running: false },
  status: { printableStatus: 'Stopped' },
}

const mockSSHKey: SSHKey = {
  id: 'key-1',
  name: 'workstation',
  publicKey: 'ssh-ed25519 AAAA user@host',
  createdAt: '2024-01-01T00:00:00Z',
}

// ── helpers ───────────────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Component = (Route as any).component as React.ComponentType

function renderPage() {
  return render(<Component />)
}

describe('CreateVM page', () => {
  const mockMutate = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useCreateVM).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    } as unknown as ReturnType<typeof useCreateVM>)
    vi.mocked(useDistros).mockReturnValue({
      data: [mockDistro],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useDistros>)
    vi.mocked(useNamespaces).mockReturnValue({
      data: ['default', 'staging'],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useNamespaces>)
    vi.mocked(useSSHKeys).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useSSHKeys>)
  })

  it('renders all required form fields', () => {
    renderPage()

    expect(screen.getByLabelText('VM Name')).toBeInTheDocument()
    expect(screen.getByText('Namespace')).toBeInTheDocument()
    expect(screen.getByLabelText('CPU Cores')).toBeInTheDocument()
    expect(screen.getByLabelText('Memory (MiB)')).toBeInTheDocument()
    expect(screen.getByLabelText('Disk (GiB)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create VM' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('disables submit button while distros are loading', () => {
    vi.mocked(useDistros).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as unknown as ReturnType<typeof useDistros>)

    renderPage()

    expect(screen.getByRole('button', { name: 'Create VM' })).toBeDisabled()
  })

  it('shows an error alert when distros fail to load', () => {
    vi.mocked(useDistros).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: { message: 'Failed to fetch distros', code: 'FETCH_ERR' },
    } as unknown as ReturnType<typeof useDistros>)

    renderPage()

    // Message appears in both the top-level error alert and the version field description.
    expect(screen.getAllByText('Failed to fetch distros').length).toBeGreaterThan(0)
  })

  it('shows validation error when VM name is empty', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    expect(screen.getByText('VM name is required.')).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error for invalid DNS-1123 name', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'INVALID_NAME!')
    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    expect(
      screen.getByText(/VM name must be DNS-1123 compatible/i),
    ).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error when no distro is selected', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'valid-vm')
    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    expect(screen.getByText(/Please select a distro/i)).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error for CPU out of range', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'valid-vm')

    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[0], { target: { value: 'default' } })
    fireEvent.change(selects[1], { target: { value: 'ubuntu' } })

    // Clear then type '0' → numeric 0 which fails Zod's .min(1)
    await user.clear(screen.getByLabelText('CPU Cores'))
    await user.type(screen.getByLabelText('CPU Cores'), '0')

    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    await waitFor(() => {
      expect(
        screen.getByText('CPU cores must be at least 1.'),
      ).toBeInTheDocument()
    })
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error when memory is too low', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'valid-vm')

    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[0], { target: { value: 'default' } })
    fireEvent.change(selects[1], { target: { value: 'ubuntu' } })

    // Clear then type '0' → numeric 0 which fails Zod's .min(256)
    await user.clear(screen.getByLabelText('Memory (MiB)'))
    await user.type(screen.getByLabelText('Memory (MiB)'), '0')

    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    await waitFor(() => {
      expect(
        screen.getByText('Memory must be at least 256 MiB.'),
      ).toBeInTheDocument()
    })
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error when disk is below distro minimum', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'valid-vm')

    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[0], { target: { value: 'default' } })
    fireEvent.change(selects[1], { target: { value: 'ubuntu' } })

    // Type 5 → passes Zod's .min(1) but handleSubmit checks against distro minDiskGb (10)
    await user.clear(screen.getByLabelText('Disk (GiB)'))
    await user.type(screen.getByLabelText('Disk (GiB)'), '5')

    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    await waitFor(() => {
      expect(screen.getByText(/Disk must be at least 10 GiB/i)).toBeInTheDocument()
    })
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('shows validation error for malformed labels', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'valid-vm')

    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[1], { target: { value: 'ubuntu' } })

    await user.type(screen.getByLabelText(/Labels/i), 'not-a-valid-label')

    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    expect(
      screen.getByText(/Labels must be one key=value pair per line/i),
    ).toBeInTheDocument()
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it('calls createVM mutate with correct payload on valid submission', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'my-vm')
    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[0], { target: { value: 'staging' } })
    fireEvent.change(selects[1], { target: { value: 'ubuntu' } })

    await user.clear(screen.getByLabelText('CPU Cores'))
    await user.type(screen.getByLabelText('CPU Cores'), '4')

    await user.clear(screen.getByLabelText('Memory (MiB)'))
    await user.type(screen.getByLabelText('Memory (MiB)'), '4096')

    await user.clear(screen.getByLabelText('Disk (GiB)'))
    await user.type(screen.getByLabelText('Disk (GiB)'), '20')

    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    expect(mockMutate).toHaveBeenCalledOnce()
    const [payload] = mockMutate.mock.calls[0]
    expect(payload).toMatchObject({
      name: 'my-vm',
      namespace: 'staging',
      distro: 'ubuntu',
      cpuCores: 4,
      memoryMb: 4096,
      diskGb: 20,
    })
  })

  it('navigates to VM detail page on successful creation', async () => {
    const user = userEvent.setup()
    mockMutate.mockImplementation(
      (_data: unknown, cbs?: { onSuccess?: (vm: VirtualMachine) => void }) => {
        cbs?.onSuccess?.(mockVM)
      },
    )
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'my-vm')

    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[1], { target: { value: 'ubuntu' } })

    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith({
        to: '/vms/$name',
        params: { name: 'my-vm' },
      })
    })
  })

  it('shows API error message when creation fails', async () => {
    const user = userEvent.setup()
    mockMutate.mockImplementation(
      (_data: unknown, cbs?: { onError?: (err: { message: string; code: string }) => void }) => {
        cbs?.onError?.({ message: 'Namespace not found', code: 'NOT_FOUND' })
      },
    )
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'my-vm')

    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[1], { target: { value: 'ubuntu' } })

    await user.click(screen.getByRole('button', { name: 'Create VM' }))

    await waitFor(() => {
      expect(screen.getByText('Namespace not found')).toBeInTheDocument()
    })
  })

  it('disables buttons and shows "Creating..." while mutation is pending', () => {
    vi.mocked(useCreateVM).mockReturnValue({
      mutate: mockMutate,
      isPending: true,
    } as unknown as ReturnType<typeof useCreateVM>)

    renderPage()

    expect(screen.getByRole('button', { name: 'Creating...' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  })

  it('navigates back to VM list when Cancel is clicked', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(mockNavigate).toHaveBeenCalledWith({ to: '/vms' })
  })

  it('populates SSH key options from the hook', () => {
    vi.mocked(useSSHKeys).mockReturnValue({
      data: [mockSSHKey],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useSSHKeys>)

    renderPage()

    // The SSH key name appears as an option in the select
    expect(screen.getByText('workstation')).toBeInTheDocument()
  })

  it('populates namespace dropdown options from the hook', () => {
    renderPage()

    const selects = screen.getAllByRole('combobox')
    expect(selects[0]).toHaveValue('default')
    expect(screen.getByText('staging')).toBeInTheDocument()
  })

  it('shows version options when a distro is selected', () => {
    renderPage()

    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[1], { target: { value: 'ubuntu' } })

    expect(screen.getByText('22.04 (latest)')).toBeInTheDocument()
    expect(screen.getByText('20.04')).toBeInTheDocument()
  })
})
