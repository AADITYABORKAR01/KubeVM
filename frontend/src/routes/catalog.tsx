import { createFileRoute } from '@tanstack/react-router'
import { TopBar } from '@/components/layout/TopBar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CardSkeleton } from '@/components/shared/LoadingSkeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { ErrorAlert } from '@/components/shared/ErrorAlert'
import { useDistros } from '@/hooks/queries/useDistros'
import { getErrorMessage } from '@/api/client'
import { Package, HardDrive, User } from 'lucide-react'

export const Route = createFileRoute('/catalog')({
  component: CatalogPage,
})

function CatalogPage() {
  const { data: distros, isLoading, error } = useDistros()

  return (
    <div className="space-y-4">
      <TopBar
        title="Distro Catalog"
        description={isLoading ? 'Loading...' : `${distros?.length ?? 0} available distribution${distros?.length !== 1 ? 's' : ''}`}
      />

      {error && <ErrorAlert message={getErrorMessage(error)} />}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : !distros?.length ? (
        <EmptyState
          icon={<Package className="h-8 w-8" />}
          title="No distros found"
          description="No distributions are configured in the catalog."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {distros.map((distro) => (
            <Card key={distro.name}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-base">{distro.displayName}</CardTitle>
                  <Badge variant="secondary" className="text-xs capitalize shrink-0">
                    {distro.family}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    {distro.defaultUser}
                  </span>
                  <span className="flex items-center gap-1">
                    <HardDrive className="h-3 w-3" />
                    min {distro.minDiskGb} GiB
                  </span>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Versions</p>
                  <div className="flex flex-wrap gap-1.5">
                    {distro.versions.map((v) => (
                      <Badge
                        key={v.version}
                        variant={v.isLatest ? 'default' : 'outline'}
                        className="text-xs font-mono"
                      >
                        {v.version}{v.isLatest ? ' ★' : ''}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
