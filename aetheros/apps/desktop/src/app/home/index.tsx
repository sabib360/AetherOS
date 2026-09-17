import { useStore } from '@nanostores/react'
import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { sessionRoute } from '@/app/routes'
import { BrandMark } from '@/components/brand-mark'
import { GlobalStatusIndicator, StopAllAgentsButton } from '@/components/system-status/global-status'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { sessionTitle } from '@/lib/chat-runtime'
import { buildContextChain, scopeDescription } from '@/lib/context-model'
import { cn } from '@/lib/utils'
import { openCommandPalette } from '@/store/command-palette'
import { stashSessionDraft } from '@/store/composer'
import { $cronJobs } from '@/store/cron'
import { $gateway } from '@/store/gateway'
import { notifyError } from '@/store/notifications'
import { $activeProfile } from '@/store/profile'
import { $allApprovalRequests } from '@/store/prompts'
import {
  $activeSessionId,
  $currentModel,
  $gatewayState,
  $sessions,
  $workingSessionIds,
} from '@/store/session'
import { $healthStatus, $systemStats, $tokenUsage } from '@/store/system'

/**
 * Home — "What is happening?" (Master 63 §10–§11).
 *
 * Every state originates from live atoms fed by the gateway/IPC layer:
 * sessions, working-session ids, parked approvals, cron jobs, health, and
 * system stats. When the gateway is offline, panels say so explicitly instead
 * of rendering decorative zeros. Every major state carries a real action
 * (Inspect / Stop / Review) wired to runtime methods — never a dead button.
 */
export function HomeView() {
  const navigate = useNavigate()
  const gatewayState = useStore($gatewayState)
  const sessions = useStore($sessions)
  const workingIds = useStore($workingSessionIds)
  const activeSessionId = useStore($activeSessionId)
  const approvals = useStore($allApprovalRequests)
  const cronJobs = useStore($cronJobs)
  const stats = useStore($systemStats)
  const health = useStore($healthStatus)
  const tokens = useStore($tokenUsage)
  const model = useStore($currentModel)

  const offline = gatewayState !== 'open' && gatewayState !== 'connected'
  const pendingApprovalSessions = useMemo(() => Object.keys(approvals), [approvals])

  const runningSessions = useMemo(
    () => sessions.filter(s => workingIds.includes(s.id)),
    [sessions, workingIds],
  )

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-7xl space-y-6 p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
            <p className="mt-1 text-sm text-(--ui-text-tertiary)">
              Live operational state — agents, tasks, approvals, automations, system health.
            </p>
            <div className="mt-2">
              <GlobalStatusIndicator />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StopAllAgentsButton />
            <Button onClick={() => navigate('/')} size="sm">
              New Chat
            </Button>
          </div>
        </header>

        {offline && (
          <Card className="border-amber-500/40 p-4" role="alert">
            <h2 className="text-sm font-semibold text-amber-500">Gateway offline</h2>
            <p className="mt-1 text-sm text-(--ui-text-tertiary)">
              Live state is unavailable while the gateway is disconnected. Cached sessions may be shown
              below where available; actions are disabled until reconnect.
            </p>
          </Card>
        )}

        {/* Needs attention — ranked, not exhaustive (§117) */}
        <IntentSection offline={offline} />

        <AttentionSection
          offline={offline}
          pendingApprovalSessions={pendingApprovalSessions}
          runningCount={runningSessions.length}
        />

        {/* Active work (§116) */}
        <ActiveWorkSection
          activeSessionId={activeSessionId}
          offline={offline}
          runningSessions={runningSessions}
        />

        {/* System + model status (§108) */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="p-4">
            <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-(--ui-text-tertiary)">
              System Health
            </h3>
            <SystemHealthBody health={health} offline={offline} stats={stats} />
          </Card>
          <Card className="p-4">
            <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-(--ui-text-tertiary)">
              Model
            </h3>
            <ModelBody model={model} offline={offline} tokens={tokens} />
          </Card>
          <Card className="p-4">
            <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-(--ui-text-tertiary)">
              Automations
            </h3>
            <AutomationsBody cronJobs={cronJobs} offline={offline} />
          </Card>
        </div>
      </div>
    </ScrollArea>
  )
}

/* ── Intent — the central interaction point ────────────────────────── */

function daypart(): string {
  const h = new Date().getHours()

  if (h < 5) {
    return 'Good night'
  }

  if (h < 12) {
    return 'Good morning'
  }

  if (h < 18) {
    return 'Good afternoon'
  }

  return 'Good evening'
}

interface Suggestion {
  description: string
  icon: string
  id: string
  label: string
  run: () => void
}

/**
 * Intent-first workspace header: contextual greeting, universal intent
 * input, and suggested actions derived from REAL state. Submitting hands
 * the text to the chat composer as a new-session draft (the agent loop
 * itself runs there) — Home never pretends to execute anything.
 */
function IntentSection({ offline }: { offline: boolean }) {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const approvals = useStore($allApprovalRequests)
  const cronJobs = useStore($cronJobs)
  const sessions = useStore($sessions)
  const workingIds = useStore($workingSessionIds)
  const profile = useStore($activeProfile)

  const pendingCount = Object.keys(approvals).length
  const runningCount = sessions.filter(s => workingIds.includes(s.id)).length
  // Transparent intent scope: what "this" means if the user acts from Home.
  const scope = scopeDescription(buildContextChain({ profile }))

  const submit = useCallback(() => {
    const value = text.trim()

    if (!value || offline) {
      return
    }

    stashSessionDraft(null, value, [])
    setText('')
    navigate('/')
  }, [navigate, offline, text])

  const suggestions = useMemo<Suggestion[]>(() => {
    const items: Suggestion[] = []

    if (pendingCount > 0) {
      items.push({
        description: `${pendingCount} waiting for a decision`,
        icon: 'shield',
        id: 'review-approvals',
        label: 'Review approvals',
        run: () => navigate('/security'),
      })
    }

    if (runningCount > 0) {
      items.push({
        description: `${runningCount} active right now`,
        icon: 'pulse',
        id: 'inspect-agents',
        label: 'Inspect running agents',
        run: () => navigate('/agents'),
      })
    }

    const recent = sessions[0]

    if (recent) {
      items.push({
        description: sessionTitle(recent),
        icon: 'history',
        id: 'resume-work',
        label: 'Resume recent work',
        run: () => navigate(sessionRoute(recent.id)),
      })
    }

    if (cronJobs.length === 0) {
      items.push({
        description: 'Let AetherOS do recurring work',
        icon: 'zap',
        id: 'create-automation',
        label: 'Create an automation',
        run: () => navigate('/automation-center'),
      })
    }

    items.push({
      description: 'Files, apps, agents, commands',
      icon: 'search',
      id: 'command-palette',
      label: 'Search everything',
      run: () => openCommandPalette(),
    })

    return items.slice(0, 4)
  }, [cronJobs.length, navigate, pendingCount, runningCount, sessions])

  return (
    <Card className="overflow-hidden p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <BrandMark className="size-10 shrink-0 rounded-[10px]" />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold tracking-tight">
            {daypart()}, operator
          </h2>
          <p className="truncate text-sm text-(--ui-text-tertiary)">
            {offline
              ? 'Gateway offline — cached state only.'
              : runningCount > 0
                ? `${runningCount} agent${runningCount === 1 ? '' : 's'} working · ${pendingCount} approval${pendingCount === 1 ? '' : 's'} waiting`
                : pendingCount > 0
                  ? `${pendingCount} approval${pendingCount === 1 ? '' : 's'} waiting for you`
                  : 'All quiet. What should AetherOS do?'}
          </p>
          {scope ? (
            <p className="mt-0.5 truncate text-xs text-(--ui-text-tertiary)" role="status">
              Using context from: {scope}
            </p>
          ) : null}
        </div>
      </div>

      <form
        className="mt-4"
        onSubmit={e => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="flex items-center gap-2 rounded-xl border border-(--ui-stroke-tertiary) bg-(--ui-bg-tertiary)/40 px-3 transition-colors focus-within:border-(--dt-ring)">
          <span aria-hidden className="codicon codicon-sparkle text-(--ui-text-tertiary)" />
          <Input
            aria-label="Ask AetherOS"
            className="h-11 flex-1 border-none bg-transparent text-sm shadow-none focus-visible:ring-0"
            disabled={offline}
            onChange={e => setText(e.target.value)}
            placeholder={offline ? 'Ask AetherOS… (unavailable offline)' : 'Ask AetherOS… ("Organize my downloads", "Prepare a release summary")'}
            value={text}
          />
          <Button disabled={offline || !text.trim()} size="sm" type="submit">
            Run
          </Button>
        </div>
      </form>

      <div aria-label="Suggested actions" className="mt-3 flex flex-wrap gap-2" role="list">
        {suggestions.map(s => (
          <button
            className="group flex items-center gap-2 rounded-lg border border-(--ui-stroke-tertiary) px-2.5 py-1.5 text-left text-xs transition-colors hover:border-(--dt-ring) hover:shadow-sm"
            key={s.id}
            onClick={s.run}
            role="listitem"
            type="button"
          >
            <span aria-hidden className={`codicon codicon-${s.icon} text-(--ui-text-tertiary) group-hover:text-foreground`} />
            <span>
              <span className="block font-medium">{s.label}</span>
              <span className="block text-(--ui-text-tertiary)">{s.description}</span>
            </span>
          </button>
        ))}
      </div>
    </Card>
  )
}

/* ── Needs attention ─────────────────────────────────────────────── */

function AttentionSection({
  offline,
  pendingApprovalSessions,
  runningCount,
}: {
  offline: boolean
  pendingApprovalSessions: string[]
  runningCount: number
}) {
  const navigate = useNavigate()

  if (offline) {
    return (
      <Card className="p-4">
        <h2 className="mb-1 text-sm font-medium uppercase tracking-wider text-(--ui-text-tertiary)">
          Needs Attention
        </h2>
        <p className="text-sm text-(--ui-text-tertiary)">Unavailable — gateway offline.</p>
      </Card>
    )
  }

  if (pendingApprovalSessions.length === 0 && runningCount === 0) {
    return (
      <Card className="p-4">
        <h2 className="mb-1 text-sm font-medium uppercase tracking-wider text-(--ui-text-tertiary)">
          Needs Attention
        </h2>
        <p className="text-sm text-(--ui-text-tertiary)">
          Nothing waiting for you. Agents are idle and no approvals are pending.
        </p>
      </Card>
    )
  }

  return (
    <Card className="p-4">
      <h2 className="mb-3 text-sm font-medium uppercase tracking-wider text-(--ui-text-tertiary)">
        Needs Attention
      </h2>
      <ul className="space-y-2">
        {pendingApprovalSessions.map(sessionId => (
          <li
            className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3"
            key={sessionId}
          >
            <span className="codicon codicon-shield text-amber-500" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">Approval required</div>
              <div className="truncate font-mono text-xs text-(--ui-text-tertiary)">{sessionId}</div>
            </div>
            <Button onClick={() => navigate('/security')} size="sm" variant="outline">
              Review
            </Button>
          </li>
        ))}
        {runningCount > 0 && (
          <li className="flex flex-wrap items-center gap-2 rounded-xl border border-(--ui-stroke-tertiary) p-3">
            <span className="codicon codicon-pulse text-(--ui-text-tertiary)" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">
                {runningCount} agent{runningCount === 1 ? '' : 's'} running
              </div>
              <div className="text-xs text-(--ui-text-tertiary)">Inspect below to pause or stop.</div>
            </div>
            <Button onClick={() => navigate('/tasks')} size="sm" variant="outline">
              Open Tasks
            </Button>
          </li>
        )}
      </ul>
    </Card>
  )
}

/* ── Active work ─────────────────────────────────────────────────── */

function ActiveWorkSection({
  activeSessionId,
  offline,
  runningSessions,
}: {
  activeSessionId: string | null
  offline: boolean
  runningSessions: ReturnType<typeof useStore<typeof $sessions>>
}) {
  const navigate = useNavigate()
  const gateway = useStore($gateway)

  const stopSession = useCallback(
    async (sessionId: string) => {
      if (!gateway) {
        notifyError(new Error('Gateway is not connected'), 'Stop unavailable while offline')

        return
      }

      try {
        await gateway.request('session.interrupt', { session_id: sessionId })
      } catch (e) {
        notifyError(e, `Failed to stop session ${sessionId.slice(0, 8)}`)
      }
    },
    [gateway],
  )

  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-wider text-(--ui-text-tertiary)">
          Active Work
        </h2>
        <span className="text-xs text-(--ui-text-tertiary)" role="status">
          {offline ? 'Paused — offline' : `Live · ${runningSessions.length} running`}
        </span>
      </div>
      {runningSessions.length === 0 ? (
        <div className="py-4 text-center">
          <p className="text-sm text-(--ui-text-tertiary)">
            {offline
              ? 'Live agent state is unavailable while offline.'
              : 'No agents running. Start a chat or create a task to put agents to work.'}
          </p>
          {!offline && (
            <div className="mt-3 flex justify-center gap-2">
              <Button onClick={() => navigate('/')} size="sm" variant="outline">
                New Chat
              </Button>
              <Button onClick={() => navigate('/tasks')} size="sm" variant="outline">
                Create Task
              </Button>
            </div>
          )}
        </div>
      ) : (
        <ul className="space-y-2">
          {runningSessions.map(session => (
            <li
              className={cn(
                'flex flex-wrap items-center gap-2 rounded-xl border p-3',
                session.id === activeSessionId
                  ? 'border-(--dt-ring)'
                  : 'border-(--ui-stroke-tertiary)',
              )}
              key={session.id}
            >
              <span aria-hidden className="size-2 shrink-0 rounded-full bg-blue-500" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{sessionTitle(session)}</div>
                <div className="truncate font-mono text-xs text-(--ui-text-tertiary)">
                  {session.id}
                  {session.id === activeSessionId ? ' · this session' : ''}
                </div>
              </div>
              <Button onClick={() => navigate(sessionRoute(session.id))} size="sm" variant="outline">
                Inspect
              </Button>
              <Button
                disabled={offline}
                onClick={() => stopSession(session.id)}
                size="sm"
                title={offline ? 'Unavailable while offline' : 'Interrupt this session'}
                variant="outline"
              >
                Stop
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/* ── System health (real stores, honest freshness) ───────────────── */

function SystemHealthBody({
  health,
  offline,
  stats,
}: {
  health: ReturnType<typeof useStore<typeof $healthStatus>>
  offline: boolean
  stats: ReturnType<typeof useStore<typeof $systemStats>>
}) {
  if (offline) {
    return <p className="text-sm text-(--ui-text-tertiary)">Unavailable — gateway offline.</p>
  }

  if (!stats && !health) {
    return (
      <div aria-label="Loading system health" className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-32" />
      </div>
    )
  }

  return (
    <dl className="space-y-3">
      <div className="rounded-xl border border-(--ui-stroke-tertiary) p-3">
        <dt className="text-xs font-medium uppercase tracking-wider text-(--ui-text-tertiary)">CPU</dt>
        <dd className="mt-1 text-lg font-semibold tracking-tight">
          {stats ? `${stats.cpu}%` : 'Not reported'}
        </dd>
        {stats && <dd className="text-xs text-(--ui-text-tertiary)">{stats.platform}</dd>}
      </div>
      <div className="rounded-xl border border-(--ui-stroke-tertiary) p-3">
        <dt className="text-xs font-medium uppercase tracking-wider text-(--ui-text-tertiary)">Memory</dt>
        <dd className="mt-1 text-lg font-semibold tracking-tight">
          {stats
            ? `${Math.round(stats.memory.used / 1024)}GB / ${Math.round(stats.memory.total / 1024)}GB`
            : 'Not reported'}
        </dd>
      </div>
      <div className="rounded-xl border border-(--ui-stroke-tertiary) p-3">
        <dt className="text-xs font-medium uppercase tracking-wider text-(--ui-text-tertiary)">Status</dt>
        <dd className="mt-1 text-lg font-semibold tracking-tight">
          {health ? (health.overall === 'healthy' ? 'All Systems Go' : health.overall) : 'Not reported'}
        </dd>
        {health && (
          <dd className="text-xs text-(--ui-text-tertiary)">
            {health.services.length} service{health.services.length === 1 ? '' : 's'} reporting
          </dd>
        )}
      </div>
    </dl>
  )
}

function ModelBody({
  model,
  offline,
  tokens,
}: {
  model: string
  offline: boolean
  tokens: ReturnType<typeof useStore<typeof $tokenUsage>>
}) {
  const navigate = useNavigate()

  if (offline) {
    return <p className="text-sm text-(--ui-text-tertiary)">Unavailable — gateway offline.</p>
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-(--ui-stroke-tertiary) p-3">
        <div className="text-xs font-medium uppercase tracking-wider text-(--ui-text-tertiary)">
          Current Model
        </div>
        <div className="mt-1 text-lg font-semibold tracking-tight">{model || 'Not configured'}</div>
        <div className="mt-0.5 text-xs text-(--ui-text-tertiary)">
          {tokens.total > 0
            ? `${tokens.total.toLocaleString()} tokens this session (${tokens.input} in / ${tokens.output} out)`
            : 'No usage recorded this session'}
        </div>
      </div>
      <Button onClick={() => navigate('/models')} size="sm" variant="outline">
        {model ? 'Switch Model' : 'Choose Model'}
      </Button>
    </div>
  )
}

function AutomationsBody({
  cronJobs,
  offline,
}: {
  cronJobs: ReturnType<typeof useStore<typeof $cronJobs>>
  offline: boolean
}) {
  const navigate = useNavigate()

  if (offline) {
    return <p className="text-sm text-(--ui-text-tertiary)">Unavailable — gateway offline.</p>
  }

  if (cronJobs.length === 0) {
    return (
      <div className="py-2 text-center">
        <p className="text-sm text-(--ui-text-tertiary)">No scheduled automations.</p>
        <p className="mt-1 text-xs text-(--ui-text-tertiary)">
          Create an automation to let AetherOS perform recurring work for you.
        </p>
        <Button className="mt-3" onClick={() => navigate('/automation-center')} size="sm" variant="outline">
          Create Automation
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-sm" role="status">
        {cronJobs.length} scheduled automation{cronJobs.length === 1 ? '' : 's'}
        {' · '}
        {cronJobs.filter(j => j.enabled).length} active
      </p>
      <ul className="space-y-1.5">
        {cronJobs.slice(0, 4).map(job => (
          <li
            className="truncate rounded-lg border border-(--ui-stroke-tertiary) px-2.5 py-1.5 text-sm"
            key={job.id}
          >
            {job.name || job.id}
            {!job.enabled ? (
              <span className="ml-2 text-xs text-(--ui-text-tertiary)">disabled</span>
            ) : null}
          </li>
        ))}
      </ul>
      <Button onClick={() => navigate('/automation-center')} size="sm" variant="outline">
        Open Automations
      </Button>
    </div>
  )
}
