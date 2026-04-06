import { Outlet } from '@tanstack/react-router'
import { Sidebar } from './Sidebar'
import { Toaster } from '@/components/ui/sonner'

export function AppShell() {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="pl-56 min-h-screen">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <Outlet />
        </div>
      </main>
      <Toaster richColors position="bottom-right" />
    </div>
  )
}
