import { PageDescription, PageHeader, PageShell, PageTitle } from '@/app/page-shell'
import { EmptyState } from '@/app/projects'

export function ModelsView() {
  return (
    <PageShell
      header={
        <PageHeader className="w-full">
          <div>
            <PageTitle>Models</PageTitle>
            <PageDescription>Manage AI models and providers</PageDescription>
          </div>
        </PageHeader>
      }
    >
      <EmptyState
        icon="symbol-method"
        title="Model management"
        description="Configure and switch between AI models"
      />
    </PageShell>
  )
}
