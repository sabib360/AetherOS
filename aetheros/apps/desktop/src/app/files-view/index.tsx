import { PageDescription, PageHeader, PageShell, PageTitle } from '@/app/page-shell'
import { EmptyState } from '@/app/projects'

export function FilesView() {
  return (
    <PageShell
      header={
        <PageHeader className="w-full">
          <div>
            <PageTitle>Files</PageTitle>
            <PageDescription>Browse and manage your files</PageDescription>
          </div>
        </PageHeader>
      }
    >
      <EmptyState
        icon="file-directory"
        title="File browser"
        description="Open a folder to browse files"
      />
    </PageShell>
  )
}
