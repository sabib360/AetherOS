import { useStore } from '@nanostores/react'
import { useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { $healthStatus, $systemStats, $tokenUsage } from '@/store/system'
import { $recentChats, $projects } from '@/store/workspace'

export function HomeView() {
  const navigate = useNavigate()
  const stats = useStore($systemStats)
  const health = useStore($healthStatus)
  const tokens = useStore($tokenUsage)
  const recentChats = useStore($recentChats)
  const projects = useStore($projects)

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-5xl space-y-6 p-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Welcome to AetherOS</h1>
            <p className="mt-1 text-sm text-(--ui-text-tertiary)">
              Your Desktop AI Operating System
            </p>
          </div>
          <Button onClick={() => navigate('/new')} size="sm">
            <Codicon className="mr-1.5" name="add" size="0.875rem" />
            New Chat
          </Button>
        </header>

        <QuickStartGrid />

        <StatsGrid stats={stats} health={health} tokens={tokens} />

        <div className="grid gap-6 lg:grid-cols-2">
          <RecentChatsSection chats={recentChats} onNavigate={navigate} />
          <ProjectsSection projects={projects} onNavigate={navigate} />
        </div>
      </div>
    </ScrollArea>
  )
}

function QuickStartGrid() {
  const navigate = useNavigate()

  const actions = [
    { icon: 'comment-discussion', label: 'Start Chat', desc: 'Talk to your AI agent', route: '/new', color: 'from-blue-500/20 to-blue-600/10' },
    { icon: 'file-directory', label: 'Open Project', desc: 'Browse your workspaces', route: '/projects', color: 'from-emerald-500/20 to-emerald-600/10' },
    { icon: 'extensions', label: 'Browse Skills', desc: 'Install new capabilities', route: '/skills', color: 'from-violet-500/20 to-violet-600/10' },
    { icon: 'settings-gear', label: 'Configure', desc: 'Set up providers & models', route: '/settings', color: 'from-amber-500/20 to-amber-600/10' }
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {actions.map(action => (
        <button
          className={cn(
            'group relative overflow-hidden rounded-xl border border-(--ui-stroke-tertiary) p-4 text-left transition-all hover:border-(--dt-ring) hover:shadow-sm',
            'bg-gradient-to-br',
            action.color
          )}
          key={action.label}
          onClick={() => navigate(action.route)}
          type="button"
        >
          <Codicon className="mb-2 text-(--ui-text-tertiary) group-hover:text-foreground" name={action.icon as any} size="1.25rem" />
          <h3 className="text-sm font-medium">{action.label}</h3>
          <p className="mt-0.5 text-xs text-(--ui-text-tertiary)">{action.desc}</p>
        </button>
      ))}
    </div>
  )
}

function StatsGrid({ stats, health, tokens }: { stats: any; health: any; tokens: any }) {
  const items = [
    {
      icon: 'dashboard',
      label: 'CPU',
      value: stats ? `${stats.cpu}%` : <Skeleton className="h-4 w-12" />,
      detail: stats?.platform ?? ''
    },
    {
      icon: 'symbol-method',
      label: 'Memory',
      value: stats ? `${Math.round(stats.memory.used / 1024)}GB / ${Math.round(stats.memory.total / 1024)}GB` : <Skeleton className="h-4 w-20" />,
      detail: stats ? `${stats.memory.percent}% used` : ''
    },
    {
      icon: 'check',
      label: 'Status',
      value: health?.overall === 'healthy' ? 'All Systems Go' : health?.overall ?? <Skeleton className="h-4 w-16" />,
      detail: `${health?.services?.length ?? 0} services running`,
      valueClass: health?.overall === 'healthy' ? 'text-emerald-500' : undefined
    },
    {
      icon: 'symbol-method',
      label: 'Tokens (Session)',
      value: tokens.total > 0 ? `${tokens.total.toLocaleString()}` : '0',
      detail: `${tokens.input} in / ${tokens.output} out`
    }
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(item => (
        <div
          className="rounded-xl border border-(--ui-stroke-tertiary) bg-(--ui-bg-tertiary)/20 p-4"
          key={item.label}
        >
          <div className="flex items-center gap-2 text-(--ui-text-tertiary)">
            <Codicon name={item.icon as any} size="1rem" />
            <span className="text-xs font-medium uppercase tracking-wider">{item.label}</span>
          </div>
          <div className={cn('mt-1.5 text-lg font-semibold tracking-tight', item.valueClass)}>{item.value}</div>
          <div className="mt-0.5 text-xs text-(--ui-text-tertiary)">{item.detail}</div>
        </div>
      ))}
    </div>
  )
}

function RecentChatsSection({ chats, onNavigate }: { chats: any[]; onNavigate: (path: string) => void }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Recent Chats</h2>
        <Button className="text-xs" onClick={() => onNavigate('/chat')} size="inline" variant="text">
          View all
        </Button>
      </div>
      <div className="space-y-1">
        {chats.length === 0 ? (
          <p className="py-8 text-center text-xs text-(--ui-text-tertiary)">
            No recent chats. Start a new conversation to begin.
          </p>
        ) : (
          chats.slice(0, 5).map(chat => (
            <button
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-(--ui-control-hover-background)"
              key={chat.id}
              onClick={() => onNavigate(`/${chat.id}`)}
              type="button"
            >
              <Codicon className="shrink-0 text-(--ui-text-tertiary)" name="comment" size="1rem" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{chat.title || 'Untitled Chat'}</div>
                <div className="truncate text-xs text-(--ui-text-tertiary)">{chat.lastMessage}</div>
              </div>
              <span className="shrink-0 text-xs text-(--ui-text-tertiary)">
                {formatTimestamp(chat.timestamp)}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  )
}

function ProjectsSection({ projects, onNavigate }: { projects: any[]; onNavigate: (path: string) => void }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Projects</h2>
        <Button className="text-xs" onClick={() => onNavigate('/projects')} size="inline" variant="text">
          View all
        </Button>
      </div>
      <div className="space-y-1">
        {projects.length === 0 ? (
          <p className="py-8 text-center text-xs text-(--ui-text-tertiary)">
            No projects yet. Open a folder to get started.
          </p>
        ) : (
          projects.slice(0, 5).map(project => (
            <button
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-(--ui-control-hover-background)"
              key={project.id}
              onClick={() => onNavigate(`/projects/${project.id}`)}
              type="button"
            >
              <Codicon className="shrink-0 text-(--ui-text-tertiary)" name="project" size="1rem" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{project.name}</div>
                <div className="truncate text-xs text-(--ui-text-tertiary)">{project.path}</div>
              </div>
              {project.branch && (
                <span className="shrink-0 rounded bg-(--ui-bg-tertiary)/60 px-1.5 py-0.5 text-[0.625rem] font-mono text-(--ui-text-tertiary)">
                  {project.branch}
                </span>
              )}
            </button>
          ))
        )}
      </div>
    </div>
  )
}

function formatTimestamp(ts: number): string {
  if (!ts) return ''
  const now = Date.now()
  const diff = now - ts
  if (diff < 60000) return 'just now'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  return new Date(ts).toLocaleDateString()
}
