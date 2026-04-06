import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Radix UI and browser API polyfills for jsdom
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}))

// Silence console.error for expected React/DOM warnings in tests
const originalError = console.error.bind(console)
vi.stubGlobal('console', {
  ...console,
  error: (...args: unknown[]) => {
    const msg = typeof args[0] === 'string' ? args[0] : ''
    if (
      msg.includes('Warning: An update to') ||
      msg.includes('act(') ||
      msg.includes('React does not recognize')
    ) {
      return
    }
    originalError(...args)
  },
})
