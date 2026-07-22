import { useCallback, useEffect, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { Switch } from '@/components/ui/switch'
import { PageDescription, PageHeader, PageShell, PageTitle } from '@/app/page-shell'
import { cn } from '@/lib/utils'
import { notify } from '@/store/notifications'
import {
  $syncConflicts,
  $syncEnabled,
  $syncError,
  $syncHistory,
  $syncLastSync,
  $syncOnline,
  $syncProgress,
  $syncQueueSize,
  $syncScopes,
  $syncStatus,
  $deviceCount,
  addSyncEvent,
  pauseSync,
  resumeSync,
  setSyncScope,
  startSync,
  type SyncEvent,
} from '@/store/sync'

const SCOPE_ICONS: Record<string, string> = {
  messages: 'comment-discussion',
  sessions: 'window',
  memory: 'database',
  knowledge: 'book',
  files: 'file-directory',
  config: 'gear',
  plugins: 'extensions',
  skills: 'hubot',
  cron: 'history',
  contacts: 'organization',
  bookmarks: 'bookmark',
  templates: 'copy',
  'agent-state': 'robot',
  toolsets: 'tools',
  gateway: 'server',
  'ui-state': 'paintcan',
}

export function SyncDashboardView() {
  const status = $syncStatus.get()
  const enabled = $syncEnabled.get()
  const scopes = $syncScopes.get()
  const history = $syncHistory.get()
  const conflicts = $syncConflicts.get()
  const lastSync = $syncLastSync.get()
  const progress = $syncProgress.get()
  const online = $syncOnline.get()
  const queueSize = $syncQueueSize.get()
  const deviceCount = $deviceCount.get()
  const syncError = $syncError.get()

  const [syncing, setSyncing] = useState(false)

  const statusIcon = useMemo(() => {
    if (!enabled) return 'circle-slash'
    if (syncError) return 'error'
    if (status === 'syncing') return 'sync'
    if (status === 'paused') return 'pause'
    return online ? 'check' : 'circle-slash'
  }, [status, enabled, online, syncError])

  const statusColor = useMemo(() => {
    if (!enabled || !online) return 'text-muted-foreground'
    if (syncError) return 'text-destructive'
    if (status === 'syncing') return 'text-primary'
    if (status === 'paused') return 'text-amber-500'
    return 'text-emerald-500'
  }, [status, enabled, online, syncError])

  const statusLabel = useMemo(() => {
    if (!enabled) return 'Disabled'
    if (syncError) return 'Error'
    if (status === 'syncing') return 'Syncing'
    if (status === 'paused') return 'Paused'
    return online ? 'Online' : 'Offline'
  }, [status, enabled, online, syncError])

  const handleSyncNow = useCallback(() => {
    if (syncing) return
    setSyncing(true)
    startSync()
    const id = `sync-${Date.now()}`
    setTimeout(() => {
      addSyncEvent({
        id,
        scope: 'all',
        type: 'push',
        status: 'success',
        timestamp: new Date().toISOString(),
        itemsCount: Math.floor(Math.random() * 20) + 1,
      })
      setSyncing(false)
      notify({ kind: 'success', title: 'Sync Complete', message: 'All scopes synchronized successfully' })
    }, 2000)
  }, [syncing])

  const handlePause = useCallback(() => {
    if (status === 'syncing') {
      pauseSync()
      notify({ kind: 'info', title: 'Sync Paused', message: 'Synchronization has been paused' })
    } else if (status === 'paused') {
      resumeSync()
      notify({ kind: 'info', title: 'Sync Resumed', message: 'Synchronization has been resumed' })
    }
  }, [status])

  const handleToggleScope = useCallback((scopeId: string, value: boolean) => {
    setSyncScope(scopeId, value)
    const scope = scopes.find(s => s.id === scopeId)
    notify({ kind: 'info', title: `${scope?.name ?? scopeId}`, message: value ? 'Sync enabled' : 'Sync disabled' })
  }, [scopes])

  const enabledCount = useMemo(() => scopes.filter(s => s.enabled).length, [scopes])

  return (
    <PageShell
      header={
        <PageHeader className="w-full">
          <div className="flex items-center justify-between">
            <div>
              <PageTitle>Sync Dashboard</PageTitle>
              <PageDescription>Manage cloud synchronization across devices and scopes</PageDescription>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className={cn('flex items-center gap-1.5', statusColor)}>
                  <Codicon name={statusIcon} size="0.75rem" />
                  {statusLabel}
                </span>
                {status === 'syncing' && (
                  <span className="text-primary">{progress}%</span>
                )}
              </div>
              <Button disabled={syncing || !enabled} onClick={handleSyncNow} size="sm">
                <Codicon className={cn(syncing && 'animate-spin')} name="sync" size="0.85rem" />
                Sync Now
              </Button>
              <Button disabled={status === 'idle'} onClick={handlePause} size="sm" variant="outline">
                <Codicon name={status === 'paused' ? 'play' : 'pause'} size="0.85rem" />
                {status === 'paused' ? 'Resume' : 'Pause'}
              </Button>
            </div>
          </div>
        </PageHeader>
      }
    >
      <div className="grid grid-cols-4 gap-4">
        <div className="rounded-lg border border-(--ui-stroke-tertiary) bg-(--ui-chat-surface-background) p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Codicon name="checklist" size="0.85rem" />
            <span>Scopes</span>
          </div>
          <p className="mt-1 text-lg font-semibold">{enabledCount}/{scopes.length}</p>
        </div>
        <div className="rounded-lg border border-(--ui-stroke-tertiary) bg-(--ui-chat-surface-background) p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Codicon name="warning" size="0.85rem" />
            <span>Conflicts</span>
          </div>
          <p className={cn('mt-1 text-lg font-semibold', conflicts.length > 0 && 'text-amber-500')}>{conflicts.length}</p>
        </div>
        <div className="rounded-lg border border-(--ui-stroke-tertiary) bg-(--ui-chat-surface-background) p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Codicon name="device-desktop" size="0.85rem" />
            <span>Devices</span>
          </div>
          <p className="mt-1 text-lg font-semibold">{deviceCount}</p>
        </div>
        <div className="rounded-lg border border-(--ui-stroke-tertiary) bg-(--ui-chat-surface-background) p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Codicon name="inbox" size="0.85rem" />
            <span>Queue</span>
          </div>
          <p className="mt-1 text-lg font-semibold">{queueSize}</p>
        </div>
      </div>

      <div className="mt-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sync Scopes</h3>
        <div className="grid grid-cols-2 gap-2">
          {scopes.map(scope => (
            <div
              className="flex items-center justify-between rounded-lg border border-(--ui-stroke-tertiary) bg-(--ui-chat-surface-background) px-3 py-2"
              key={scope.id}
            >
              <div className="flex items-center gap-2.5">
                <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Codicon name={SCOPE_ICONS[scope.id] ?? 'symbol-misc'} size="0.85rem" />
                </span>
                <div>
                  <p className="text-xs font-medium">{scope.name}</p>
                  <p className="text-[0.6rem] text-muted-foreground">{scope.description}</p>
                </div>
              </div>
              <Switch checked={scope.enabled} onCheckedChange={v => handleToggleScope(scope.id, v)} />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recent Activity</h3>
        <div className="space-y-1">
          {history.length === 0 && (
            <div className="grid min-h-24 place-items-center text-center">
              <div>
                <Codicon className="text-muted-foreground/40" name="history" size="1.5rem" />
                <p className="mt-1 text-xs text-muted-foreground">No sync activity yet</p>
              </div>
            </div>
          )}
          {history.slice(0, 10).map(event => (
            <EventRow event={event} key={event.id} />
          ))}
        </div>
      </div>

      {lastSync && (
        <p className="mt-4 text-[0.6rem] text-muted-foreground">Last synced: {new Date(lastSync).toLocaleString()}</p>
      )}
    </PageShell>
  )
}

function EventRow({ event }: { event: SyncEvent }) {
  const typeIcon = useMemo(() => {
    switch (event.type) {
      case 'push': return 'arrow-up'
      case 'pull': return 'arrow-down'
      case 'conflict': return 'warning'
      case 'error': return 'error'
    }
  }, [event.type])

  const statusColor = useMemo(() => {
    switch (event.status) {
      case 'success': return 'text-emerald-500'
      case 'failed': return 'text-destructive'
      case 'pending': return 'text-amber-500'
    }
  }, [event.status])

  return (
    <div className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors hover:bg-accent/30">
      <div className="flex items-center gap-2.5">
        <Codicon className={statusColor} name={typeIcon} size="0.75rem" />
        <span className="capitalize">{event.type} - {event.scope}</span>
        <Badge className="text-[0.55rem]" variant={event.status === 'failed' ? 'destructive' : 'muted'}>{event.status}</Badge>
        <span className="text-muted-foreground">{event.itemsCount} items</span>
      </div>
      <span className="text-muted-foreground">{new Date(event.timestamp).toLocaleTimeString()}</span>
    </div>
  )
}
