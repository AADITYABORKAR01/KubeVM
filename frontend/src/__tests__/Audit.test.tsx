import React from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import type { AuditEntry } from '@/types/audit'

// ── router mock ───────────────────────────────────────────────────────────────
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: unknown) => opts,
}))

// ── hook mock ─────────────────────────────────────────────────────────────────
vi.mock('@/hooks/queries/useAudit', () => ({ useAuditLog: vi.fn() }))

// ── Radix Select → native <select> ───────────────────────────────────────────
vi.mock('@/components/ui/select', () => ({
  Select: ({
    children,
    value,
    onValueChange,
  }: {
    children: React.ReactNode
    value?: string
    onValueChange?: (v: string) => void
  }) => (
    <select value={value ?? ''} onChange={(e) => onValueChange?.(e.target.value)}>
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
import { useAuditLog } from '@/hooks/queries/useAudit'
import { Route } from '@/routes/audit'

// ── fixtures ──────────────────────────────────────────────────────────────────
const makeEntry = (
  id: string,
  vmName: string,
  action: string,
  status: 'success' | 'error',
): AuditEntry => ({
  id,
  vmName,
  action,
  payload: `{"id":"${id}"}`,
  status,
  createdAt: '2024-06-01T10:00:00Z',
})

const entrySuccess = makeEntry('1', 'vm-alpha', 'start', 'success')
const entryError = makeEntry('2', 'vm-beta', 'stop', 'error')

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Component = (Route as any).component as React.ComponentType

function renderPage() {
  return render(<Component />)
}

describe('Audit page', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(useAuditLog).mockReturnValue({
      data: [entrySuccess, entryError],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useAuditLog>)
  })

  // ── loading & data states ─────────────────────────────────────────────────

  it('shows a loading skeleton while fetching', () => {
    vi.mocked(useAuditLog).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as unknown as ReturnType<typeof useAuditLog>)

    renderPage()

    // While loading, no table should be rendered
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows empty state when there are no audit entries', () => {
    vi.mocked(useAuditLog).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useAuditLog>)

    renderPage()

    expect(screen.getByText('No audit entries')).toBeInTheDocument()
    expect(
      screen.getByText(/No records found for current filters/i),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('renders audit entries in the table', () => {
    renderPage()

    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByText('vm-alpha')).toBeInTheDocument()
    expect(screen.getByText('vm-beta')).toBeInTheDocument()
    expect(screen.getByText('start')).toBeInTheDocument()
    expect(screen.getByText('stop')).toBeInTheDocument()
  })

  it('shows an error alert when the audit fetch fails', () => {
    vi.mocked(useAuditLog).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: { message: 'Forbidden', code: 'AUTH_ERR' },
    } as unknown as ReturnType<typeof useAuditLog>)

    renderPage()

    expect(screen.getByText('Forbidden')).toBeInTheDocument()
  })

  // ── status badge styling ──────────────────────────────────────────────────

  it('applies success badge class to "success" status cells', () => {
    renderPage()

    const table = screen.getByRole('table')
    // Find the badge span for the 'success' entry; it contains the text 'success'
    const badges = within(table).getAllByText('success')
    expect(badges[0]).toHaveClass('text-emerald-700')
  })

  it('applies error badge class to "error" status cells', () => {
    renderPage()

    const table = screen.getByRole('table')
    const badges = within(table).getAllByText('error')
    expect(badges[0]).toHaveClass('text-red-700')
  })

  // ── filter inputs ─────────────────────────────────────────────────────────

  it('passes the vm_name filter to the hook when VM Name input changes', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('VM Name'), 'my-vm')

    // The hook should have been re-invoked with the updated filter
    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ vm_name: 'my-vm' }),
    )
  })

  it('passes the action filter to the hook when Action input changes', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('Action'), 'restart')

    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'restart' }),
    )
  })

  it('resets offset to 0 when VM Name filter changes', async () => {
    const user = userEvent.setup()
    renderPage()

    // Advance to page 2 by clicking Next
    const nextBtn = screen.getByRole('button', { name: /next/i })
    await user.click(nextBtn)

    // Now type in the VM name filter
    await user.type(screen.getByLabelText('VM Name'), 'x')

    // Offset should have been reset – the hook should be called with offset: 0
    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ offset: 0 }),
    )
  })

  it('resets offset to 0 when Status filter changes', async () => {
    const user = userEvent.setup()
    renderPage()

    // Advance to page 2 by clicking Next
    const nextBtn = screen.getByRole('button', { name: /next/i })
    await user.click(nextBtn)

    // Change the status filter select
    const selects = screen.getAllByRole('combobox')
    const statusSelect = selects[0] // first select is Status
    fireEvent.change(statusSelect, { target: { value: 'success' } })

    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ offset: 0, status: 'success' }),
    )
  })

  it('passes the status filter to the hook when Status select changes', () => {
    renderPage()

    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[0], { target: { value: 'error' } })

    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'error' }),
    )
  })

  it('passes undefined status to the hook when "all" is selected', () => {
    renderPage()

    const selects = screen.getAllByRole('combobox')
    // First change to 'error', then back to 'all'
    fireEvent.change(selects[0], { target: { value: 'error' } })
    fireEvent.change(selects[0], { target: { value: 'all' } })

    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ status: undefined }),
    )
  })

  // ── pagination ────────────────────────────────────────────────────────────

  it('disables the Previous button on the first page', () => {
    renderPage()

    expect(screen.getByRole('button', { name: /prev/i })).toBeDisabled()
  })

  it('disables the Next button when there is no more data (data < limit)', () => {
    // 2 entries < default limit of 20 → no more data
    renderPage()

    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled()
  })

  it('enables the Next button when data length equals the page limit', () => {
    // Generate exactly 20 entries (equals the default limit of 20)
    const fullPage: AuditEntry[] = Array.from({ length: 20 }, (_, i) =>
      makeEntry(String(i), `vm-${i}`, 'start', 'success'),
    )
    vi.mocked(useAuditLog).mockReturnValue({
      data: fullPage,
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useAuditLog>)

    renderPage()

    expect(screen.getByRole('button', { name: /next/i })).not.toBeDisabled()
  })

  it('increments offset by the page limit when Next is clicked', async () => {
    const user = userEvent.setup()
    const fullPage: AuditEntry[] = Array.from({ length: 20 }, (_, i) =>
      makeEntry(String(i), `vm-${i}`, 'start', 'success'),
    )
    vi.mocked(useAuditLog).mockReturnValue({
      data: fullPage,
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useAuditLog>)

    renderPage()

    await user.click(screen.getByRole('button', { name: /next/i }))

    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ offset: 20 }),
    )
  })

  it('decrements offset when Previous is clicked after advancing a page', async () => {
    const user = userEvent.setup()
    const fullPage: AuditEntry[] = Array.from({ length: 20 }, (_, i) =>
      makeEntry(String(i), `vm-${i}`, 'start', 'success'),
    )
    vi.mocked(useAuditLog).mockReturnValue({
      data: fullPage,
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useAuditLog>)

    renderPage()

    await user.click(screen.getByRole('button', { name: /next/i }))
    await user.click(screen.getByRole('button', { name: /prev/i }))

    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ offset: 0 }),
    )
  })

  it('shows the current page number and offset in the pagination bar', () => {
    renderPage()

    expect(screen.getByText(/Page 1/i)).toBeInTheDocument()
    expect(screen.getByText(/offset 0/i)).toBeInTheDocument()
  })

  it('updates the page size filter when Page Size select changes', () => {
    renderPage()

    const selects = screen.getAllByRole('combobox')
    // second select is Page Size
    const pageSizeSelect = selects[1]
    fireEvent.change(pageSizeSelect, { target: { value: '50' } })

    expect(useAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 50 }),
    )
  })
})
