import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fireEvent, act } from '@testing-library/react'
import { describe, it, vi } from 'vitest'
import type { Distro } from '@/types/catalog'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: unknown) => opts,
  useNavigate: () => vi.fn(),
}))

vi.mock('@/hooks/queries/useVMs', () => ({ useCreateVM: vi.fn() }))
vi.mock('@/hooks/queries/useDistros', () => ({ useDistros: vi.fn() }))
vi.mock('@/hooks/queries/useSSHKeys', () => ({ useSSHKeys: vi.fn() }))

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange, disabled }: any) => (
    <select value={value ?? ''} onChange={(e) => onValueChange?.(e.target.value)} disabled={disabled}>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ value, children }: any) => <option value={value}>{children}</option>,
}))

import { useCreateVM } from '@/hooks/queries/useVMs'
import { useDistros } from '@/hooks/queries/useDistros'
import { useSSHKeys } from '@/hooks/queries/useSSHKeys'
import { Route } from '@/routes/vms/create'

const mockDistro: Distro = {
  name: 'ubuntu', displayName: 'Ubuntu', family: 'ubuntu', defaultUser: 'ubuntu',
  minDiskGb: 10,
  versions: [{ version: '22.04', imageUrl: '', isLatest: true }],
}

let capturedFormData: any = null

const Component = (Route as any).component as React.ComponentType

// Wrap to intercept form submission
function WrappedComponent() {
  return <Component />
}

describe('debug CPU - await act', () => {
  const mockMutate = vi.fn()
  beforeEach(() => {
    capturedFormData = null
    vi.mocked(useCreateVM).mockReturnValue({ mutate: mockMutate, isPending: false } as any)
    vi.mocked(useDistros).mockReturnValue({ data: [mockDistro], isLoading: false, error: null } as any)
    vi.mocked(useSSHKeys).mockReturnValue({ data: [], isLoading: false, error: null } as any)
  })

  it('uses act after fireEvent to flush React state, then clear+type 0', async () => {
    const user = userEvent.setup()
    render(<WrappedComponent />)
    
    await user.type(screen.getByLabelText('VM Name'), 'valid-vm')
    
    // Use act to ensure React processes the fireEvent.change update
    await act(async () => {
      const selects = screen.getAllByRole('combobox')
      fireEvent.change(selects[0], { target: { value: 'ubuntu' } })
    })
    
    const cpuInput = screen.getByLabelText('CPU Cores') as HTMLInputElement
    console.log('CPU before clear:', cpuInput.value)
    
    await user.clear(cpuInput)
    console.log('CPU after clear:', cpuInput.value)
    
    await user.type(cpuInput, '0')
    console.log('CPU after type 0:', cpuInput.value)
    
    await user.click(screen.getByRole('button', { name: 'Create VM' }))
    
    await waitFor(() => {
      const errs: string[] = []
      document.querySelectorAll('p').forEach(p => {
        if (p.textContent?.trim()) errs.push(p.textContent.trim())
      })
      console.log('All p texts:', errs)
      console.log('mutate called:', mockMutate.mock.calls.length)
    })
  })
})
