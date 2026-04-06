import { createRootRoute } from '@tanstack/react-router'
import { AppShell } from '@/components/layout/AppShell'
import { useVMEvents } from '@/hooks/useVMEvents'

function RootLayout() {
  useVMEvents() // Start global SSE stream
  return <AppShell />
}

export const Route = createRootRoute({
  component: RootLayout,
})
