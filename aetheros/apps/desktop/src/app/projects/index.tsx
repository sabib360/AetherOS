import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { PageDescription, PageHeader, PageShell, PageTitle } from '@/app/page-shell'

export function ProjectsView() {
  return (
    <PageShell
      header={
        <PageHeader className="w-full">
          <div>
            <PageTitle>Projects</PageTitle>
            <PageDescription>Manage your workspaces and projects</PageDescription>
          </div>
          <Button size="sm">
            <Codicon className="mr-1.5" name="file-directory" size="0.875rem" />
            Open Folder
          </Button>
        </PageHeader>
      }
    >
      <EmptyState
        icon="project"
        title="No projects yet"
        description="Open a folder to add it to your projects"
        action={<Button>Open Folder</Button>}
      />
    </PageShell>
  )
}

function EmptyState({ icon, title, description, action }: { icon: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Codicon className="mb-3 text-(--ui-text-tertiary)" name={icon as any} size="2rem" />
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="mt-1 text-xs text-(--ui-text-tertiary)">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export { EmptyState }
