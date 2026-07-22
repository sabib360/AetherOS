import { PageDescription, PageHeader, PageShell, PageTitle } from '@/app/page-shell'
import { EmptyState } from '@/app/projects'

export function TasksView() {
  return (
    <PageShell
      header={
        <PageHeader className="w-full">
          <div>
            <PageTitle>Tasks</PageTitle>
            <PageDescription>Background and scheduled tasks</PageDescription>
          </div>
        </PageHeader>
      }
    >
      <EmptyState
        icon="checklist"
        title="No active tasks"
        description="Scheduled and background tasks will appear here"
      />
    </PageShell>
  )
}
