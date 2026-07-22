import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface FinishStepProps {
  onOpenWorkspace: () => void
  onStartChat: () => void
  onCreateProject: () => void
  onViewDocs: () => void
}

export function FinishStep({ onOpenWorkspace, onStartChat, onCreateProject, onViewDocs }: FinishStepProps) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center gap-10 py-16 text-center">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-green-500/20 ring-1 ring-green-500/30">
          <svg className="h-12 w-12 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h1 className="text-4xl font-bold tracking-tight">Setup Complete</h1>
        <p className="max-w-md text-muted-foreground">
          AetherOS is ready to use. Your workspace has been configured and your providers are set up.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Button onClick={onOpenWorkspace} className="h-12 px-8 text-base font-medium">
          Open Workspace
        </Button>
        <Button onClick={onStartChat} variant="secondary" className="h-12 px-8 text-base font-medium">
          Start Chat
        </Button>
        <Button onClick={onCreateProject} variant="outline" className="h-12 px-8 text-base font-medium">
          Create First Project
        </Button>
        <Button onClick={onViewDocs} variant="ghost" className="text-sm text-muted-foreground">
          View Documentation
        </Button>
      </div>
    </div>
  )
}
