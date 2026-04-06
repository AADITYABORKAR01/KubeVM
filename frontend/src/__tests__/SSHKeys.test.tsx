import React from 'react'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import type { SSHKey } from '@/types/sshKey'

// ── router mock ───────────────────────────────────────────────────────────────
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: unknown) => opts,
}))

// ── hook mocks ────────────────────────────────────────────────────────────────
vi.mock('@/hooks/queries/useSSHKeys', () => ({
  useSSHKeys: vi.fn(),
  useAddSSHKey: vi.fn(),
  useDeleteSSHKey: vi.fn(),
}))

// ── ConfirmDialog mock for reliable dialog testing ────────────────────────────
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
import { useSSHKeys, useAddSSHKey, useDeleteSSHKey } from '@/hooks/queries/useSSHKeys'
import { Route } from '@/routes/ssh-keys'

// ── fixtures ──────────────────────────────────────────────────────────────────
const makeKey = (id: string, name: string): SSHKey => ({
  id,
  name,
  publicKey: `ssh-ed25519 AAAA${id} user@host`,
  createdAt: '2024-06-01T12:00:00Z',
})

const keyAlpha = makeKey('k1', 'alpha-key')
const keyBeta = makeKey('k2', 'beta-key')

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Component = (Route as any).component as React.ComponentType

function renderPage() {
  return render(<Component />)
}

describe('SSHKeys page', () => {
  const mockMutateAdd = vi.fn()
  const mockMutateDelete = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(useSSHKeys).mockReturnValue({
      data: [keyAlpha, keyBeta],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useSSHKeys>)

    vi.mocked(useAddSSHKey).mockReturnValue({
      mutate: mockMutateAdd,
      isPending: false,
    } as unknown as ReturnType<typeof useAddSSHKey>)

    vi.mocked(useDeleteSSHKey).mockReturnValue({
      mutate: mockMutateDelete,
      isPending: false,
    } as unknown as ReturnType<typeof useDeleteSSHKey>)
  })

  // ── loading & data states ─────────────────────────────────────────────────

  it('shows a loading skeleton while fetching keys', () => {
    vi.mocked(useSSHKeys).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as unknown as ReturnType<typeof useSSHKeys>)

    renderPage()

    // TableSkeleton renders skeleton divs; verify the table is absent
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows empty state when no SSH keys exist', () => {
    vi.mocked(useSSHKeys).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useSSHKeys>)

    renderPage()

    expect(screen.getByText('No SSH keys found')).toBeInTheDocument()
    expect(
      screen.getByText(/Add your first public key/i),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('renders fetched SSH keys in the table', () => {
    renderPage()

    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByText('alpha-key')).toBeInTheDocument()
    expect(screen.getByText('beta-key')).toBeInTheDocument()
  })

  it('shows a fetch-error alert when loading fails', () => {
    vi.mocked(useSSHKeys).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: { message: 'Network error', code: 'NET_ERR' },
    } as unknown as ReturnType<typeof useSSHKeys>)

    renderPage()

    expect(screen.getByText('Network error')).toBeInTheDocument()
  })

  // ── filter ────────────────────────────────────────────────────────────────

  it('filters the key list by name', async () => {
    const user = userEvent.setup()
    renderPage()

    const filterInput = screen.getByPlaceholderText(/Filter by key name/i)
    await user.type(filterInput, 'alpha')

    expect(screen.getByText('alpha-key')).toBeInTheDocument()
    expect(screen.queryByText('beta-key')).not.toBeInTheDocument()
  })

  it('shows "no match" empty state when filter yields no results', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByPlaceholderText(/Filter by key name/i), 'zzz-nonexistent')

    expect(screen.getByText('No SSH keys match the filter')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  // ── add key form ──────────────────────────────────────────────────────────

  it('shows validation error when key name is empty', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(
      screen.getByLabelText('Public Key'),
      'ssh-ed25519 AAAA user@host',
    )
    await user.click(screen.getByRole('button', { name: 'Add SSH Key' }))

    expect(screen.getByText('Key name is required.')).toBeInTheDocument()
    expect(mockMutateAdd).not.toHaveBeenCalled()
  })

  it('shows validation error when public key does not start with ssh-', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('Name'), 'my-key')
    await user.type(
      screen.getByLabelText('Public Key'),
      'ecdsa-sha2-nistp256 AAAA invalid-prefix',
    )
    await user.click(screen.getByRole('button', { name: 'Add SSH Key' }))

    expect(
      screen.getByText(/Public key must start with an ssh-\* algorithm prefix/i),
    ).toBeInTheDocument()
    expect(mockMutateAdd).not.toHaveBeenCalled()
  })

  it('calls addKey.mutate with name and key on valid submission', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('Name'), 'workstation')
    await user.type(
      screen.getByLabelText('Public Key'),
      'ssh-ed25519 AAAA user@host',
    )
    await user.click(screen.getByRole('button', { name: 'Add SSH Key' }))

    expect(mockMutateAdd).toHaveBeenCalledOnce()
    const [payload] = mockMutateAdd.mock.calls[0]
    expect(payload).toEqual({
      name: 'workstation',
      publicKey: 'ssh-ed25519 AAAA user@host',
    })
  })

  it('resets the add-key form fields after success callback fires', async () => {
    const user = userEvent.setup()
    mockMutateAdd.mockImplementation(
      (_data: unknown, cbs?: { onSuccess?: () => void }) => {
        cbs?.onSuccess?.()
      },
    )
    renderPage()

    await user.type(screen.getByLabelText('Name'), 'my-key')
    await user.type(
      screen.getByLabelText('Public Key'),
      'ssh-ed25519 AAAA user@host',
    )
    await user.click(screen.getByRole('button', { name: 'Add SSH Key' }))

    await waitFor(() => {
      expect(screen.getByLabelText('Name')).toHaveValue('')
      expect(screen.getByLabelText('Public Key')).toHaveValue('')
    })
  })

  it('shows "Adding..." and disables the submit button while pending', () => {
    vi.mocked(useAddSSHKey).mockReturnValue({
      mutate: mockMutateAdd,
      isPending: true,
    } as unknown as ReturnType<typeof useAddSSHKey>)

    renderPage()

    expect(screen.getByRole('button', { name: 'Adding...' })).toBeDisabled()
  })

  // ── delete key flow ───────────────────────────────────────────────────────

  it('opens the confirm dialog when a delete button is clicked', async () => {
    const user = userEvent.setup()
    renderPage()

    const [firstDeleteBtn] = screen.getAllByRole('button', { name: /delete/i })
    await user.click(firstDeleteBtn)

    expect(
      screen.getByRole('alertdialog', { name: /Delete SSH key "alpha-key"/i }),
    ).toBeInTheDocument()
  })

  it('calls deleteKey.mutate with the key id when confirm is clicked', async () => {
    const user = userEvent.setup()
    renderPage()

    const [firstDeleteBtn] = screen.getAllByRole('button', { name: /delete/i })
    await user.click(firstDeleteBtn)

    const dialog = screen.getByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }))

    expect(mockMutateDelete).toHaveBeenCalledWith(
      'k1',
      expect.any(Object),
    )
  })

  it('closes the confirm dialog when Cancel is clicked', async () => {
    const user = userEvent.setup()
    renderPage()

    const [firstDeleteBtn] = screen.getAllByRole('button', { name: /delete/i })
    await user.click(firstDeleteBtn)

    const dialog = screen.getByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })
  })

  it('shows API error from the add-key mutation in the form', async () => {
    const user = userEvent.setup()
    mockMutateAdd.mockImplementation(
      (_data: unknown, cbs?: { onError?: (err: { message: string; code: string }) => void }) => {
        cbs?.onError?.({ message: 'Key already exists', code: 'CONFLICT' })
      },
    )
    renderPage()

    await user.type(screen.getByLabelText('Name'), 'dup-key')
    await user.type(
      screen.getByLabelText('Public Key'),
      'ssh-ed25519 AAAA user@host',
    )
    await user.click(screen.getByRole('button', { name: 'Add SSH Key' }))

    await waitFor(() => {
      expect(screen.getByText('Key already exists')).toBeInTheDocument()
    })
  })
})
