import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'

export const Route = createFileRoute('/ssh-keys')({
  component: SSHKeysPage,
})

function SSHKeysPage() {
  return (
    <div>
      <TopBar title="SSH Keys" description="Manage SSH public keys" />
      <p className="text-muted-foreground text-sm">Loading SSH keys…</p>
    </div>
  )
}
