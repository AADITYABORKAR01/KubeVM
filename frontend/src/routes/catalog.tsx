import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'

export const Route = createFileRoute('/catalog')({
  component: CatalogPage,
})

function CatalogPage() {
  return (
    <div>
      <TopBar title="Distro Catalog" description="Available Linux distributions" />
      <p className="text-muted-foreground text-sm">Loading catalog…</p>
    </div>
  )
}
