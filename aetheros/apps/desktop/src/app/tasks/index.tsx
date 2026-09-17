import { useStore } from '@nanostores/react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { ScrollArea } from '@/components/ui/scroll-area'
import { StatusDot } from '@/components/ui/status-dot'
import { Table } from '@/components/ui/table'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatTimestamp } from '@/lib/format-timestamp'
import { cn } from '@/lib/utils'
import { $desktopActionTasks } from '@/store/activity'
import { $cronJobs } from '@/store/cron'

export function TasksView() {
  const navigate = useNavigate()
  const cronJobs = useStore($cronJobs)
  const actionTasks = useStore($desktopActionTasks)

  // Collect all tasks from both sources
  const allTasks = [
    ...cronJobs.map((job: any) => ({
      id: `cron:${job.id}`,
      title: job.title || 'Unnamed Cron Job',
      description: job.schedule || 'Scheduled job',
      status: job.status || 'pending',
      type: 'cron',
      createdAt: job.createdAt || Date.now(),
      lastRun: job.nextRun || null,
      agent: job.agent || 'System',
    })),
    ...Object.values(actionTasks).map((task: any) => ({
      id: `action:${task.status.name}`,
      title: task.status.name || 'Action',
      description: task.status.description || '',
      status: task.status.running ? 'running' : task.status.exit_code === 0 ? 'success' : 'error',
      type: 'action',
      createdAt: task.updatedAt || Date.now(),
      lastRun: task.updatedAt ? new Date(task.updatedAt).toLocaleString() : null,
      agent: 'Agent',
    })),
  ]

  // Sort by creation date, newest first
  allTasks.sort((a, b) => b.createdAt - a.createdAt)

  const activeTasks = allTasks.filter(t => t.status !== 'completed' && t.status !== 'cancelled')
  const completedTasks = allTasks.filter(t => t.status === 'completed' || t.status === 'success')
  const failedTasks = allTasks.filter(t => t.status === 'error' || t.status === 'failed')

  type TaskFilter = 'active' | 'completed' | 'failed' | 'all'
  const [filter, setFilter] = useState<TaskFilter>('all')

  const visibleTasks =
    filter === 'active'
      ? activeTasks
      : filter === 'completed'
        ? completedTasks
        : filter === 'failed'
          ? failedTasks
          : allTasks

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-7xl space-y-6 p-6">
        <Card className="p-6">
          <h2 className="text-2xl font-semibold tracking-tight">Tasks</h2>
          <p className="text-(--ui-text-tertiary) mb-4">Background and scheduled tasks</p>

          <div className="grid gap-4 mb-6 sm:grid-cols-3">
            <TaskSummaryCard
              active={filter === 'active'}
              count={activeTasks.length}
              label="Active"
              onSelect={() => setFilter(filter === 'active' ? 'all' : 'active')}
              status="running"
            />
            <TaskSummaryCard
              active={filter === 'completed'}
              count={completedTasks.length}
              label="Completed"
              onSelect={() => setFilter(filter === 'completed' ? 'all' : 'completed')}
              status="success"
            />
            <TaskSummaryCard
              active={filter === 'failed'}
              count={failedTasks.length}
              label="Failed"
              onSelect={() => setFilter(filter === 'failed' ? 'all' : 'failed')}
              status="error"
            />
          </div>

          {allTasks.length === 0 ? (
            <EmptyState
              description="Scheduled and background tasks will appear here"
              icon="checklist"
              title="No active tasks"
            />
          ) : (
          <>
          <p className="mb-2 text-xs text-(--ui-text-tertiary)" role="status">
            Showing {Math.min(visibleTasks.length, 20)} of {visibleTasks.length} task{visibleTasks.length === 1 ? '' : 's'}
            {filter !== 'all' ? ` · filtered by ${filter} — select again to clear` : ''}
          </p>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>Task</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>Type</TableHeader>
                <TableHeader>Created</TableHeader>
                <TableHeader>Last Run</TableHeader>
                <TableHeader>Actions</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {visibleTasks.length === 0 ? (
                <TableRow>
                  <TableCell className="py-6 text-center text-sm text-(--ui-text-tertiary)" colSpan={6}>
                    No {filter} tasks — select the filter again to show all tasks.
                  </TableCell>
                </TableRow>
              ) : null}
              {visibleTasks.slice(0, 20).map((task: any) => (
                  <TableRow key={task.id}>
                    <TableCell className="font-medium">
                      <div className="truncate max-w-xs">{task.title}</div>
                      {task.description && (
                        <div className="text-xs text-(--ui-text-tertiary) truncate">
                          {task.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusDot size="sm" status={task.status} />
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{task.type}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs text-(--ui-text-tertiary)">{formatTimestamp(task.createdAt)}</div>
                    </TableCell>
                    <TableCell>
                      {task.lastRun ? (
                        <div className="text-xs text-(--ui-text-tertiary)">{formatTimestamp(task.lastRun)}</div>
                      ) : (
                        <div className="text-xs text-(--ui-text-tertiary)">—</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button
                        aria-label="View task details"
                        className="p-1.5 rounded hover:bg-(--ui-surface-hover)"
                        onClick={() => navigate(task.type === 'cron' ? '/automation-center' : '/task-orchestrator')}
                        size="icon"
                      >
                        <span className="codicon codicon-eye" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
          </>
          )}
        </Card>
      </div>
    </ScrollArea>
  )
}

interface TaskSummaryCardProps {
  active?: boolean
  label: string
  count: number
  onSelect?: () => void
  status: 'running' | 'success' | 'error'
}

function TaskSummaryCard({ active, label, count, onSelect, status }: TaskSummaryCardProps) {
  const colors = {
    running: 'from-blue-500/20 to-blue-600/10 border-blue-500/20',
    success: 'from-emerald-500/20 to-emerald-600/10 border-emerald-500/20',
    error: 'from-red-500/20 to-red-600/10 border-red-500/20',
  }

  return (
    <Card
      className={cn(
        'p-4 rounded-xl border',
        colors[status]
      )}
    >
      <button
        aria-pressed={Boolean(active)}
        className="flex w-full items-center justify-between text-left"
        onClick={onSelect}
        type="button"
      >
        <span className="text-sm font-medium">
          {label}
          {active ? <span className="ml-2 text-xs text-(--ui-text-tertiary)">●</span> : null}
        </span>
        <span className="text-2xl font-bold text-(--ui-text)">{count}</span>
      </button>
    </Card>
  )
}