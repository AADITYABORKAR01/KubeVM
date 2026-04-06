import { NavLink } from '@tanstack/react-router'
import {
  LayoutDashboard,
  Server,
  Package,
  HardDrive,
  Network,
  ShieldCheck,
  Key,
  FileText,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/',          icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/vms',       icon: Server,          label: 'Virtual Machines' },
  { to: '/catalog',   icon: Package,         label: 'Catalog' },
  { to: '/storage',   icon: HardDrive,       label: 'Storage' },
  { to: '/network',   icon: Network,         label: 'Network' },
  { to: '/admin',     icon: ShieldCheck,     label: 'Admin' },
  { to: '/ssh-keys',  icon: Key,             label: 'SSH Keys' },
  { to: '/audit',     icon: FileText,        label: 'Audit Log' },
]

export function Sidebar() {
  return (
    <aside className="fixed left-0 top-0 h-screen w-56 bg-neutral-900 flex flex-col z-40">
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-5 border-b border-neutral-800">
        <Server className="h-5 w-5 text-white" />
        <span className="text-white font-semibold text-sm tracking-wide">Industrial Cloud</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            activeOptions={{ exact: to === '/' }}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
                isActive
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-3 border-t border-neutral-800">
        <p className="text-xs text-neutral-600">KubeVirt Backend v1.0</p>
      </div>
    </aside>
  )
}
