import { Badge } from '@/components/ui/badge'
import { Codicon } from '@/components/ui/codicon'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { $securityState } from '@/store/security'

const RISK_COLORS: Record<string, string> = {
  low: 'text-emerald-500',
  medium: 'text-amber-500',
  high: 'text-orange-500',
  critical: 'text-red-500',
}

const SEVERITY_BG: Record<string, string> = {
  info: 'bg-blue-500/10 border-blue-500/20',
  warning: 'bg-amber-500/10 border-amber-500/20',
  error: 'bg-orange-500/10 border-orange-500/20',
  critical: 'bg-red-500/10 border-red-500/20',
}

export function OverviewDashboard() {
  const state = $securityState.get()
  const pendingApprovals = state.approvalRequests.filter(r => r.status === 'pending')
  const activeAlerts = state.alerts.filter(a => !a.resolved)
  const runningSandboxes = state.sandboxes.filter(s => s.status === 'running')

  return (
    <ScrollArea>
      <div className="space-y-6 p-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            icon="lock"
            label="Active Permissions"
            value={state.grants.length}
            sub={`${PERMISSION_DEFS.length} categories`}
            color="blue"
          />
          <StatCard
            icon="warning"
            label="Blocked Actions"
            value={state.blockedActionsCount}
            sub="All time total"
            color={state.blockedActionsCount > 0 ? 'amber' : 'green'}
          />
          <StatCard
            icon="check"
            label="Recent Approvals"
            value={state.recentApprovals}
            sub="This session"
            color="green"
          />
          <StatCard
            icon="container"
            label="Running Sandboxes"
            value={runningSandboxes.length}
            sub={`${state.sandboxes.length} total`}
            color="purple"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <StatCard
            icon="history"
            label="Audit Events"
            value={state.auditEntries.length}
            sub="Tracked events"
            color="slate"
          />
          <StatCard
            icon="alert"
            label="Security Alerts"
            value={activeAlerts.length}
            sub={`${state.alerts.filter(a => !a.acknowledged).length} unacknowledged`}
            color={activeAlerts.length > 0 ? 'red' : 'green'}
          />
          <StatCard
            icon="device-desktop"
            label="Connected Devices"
            value={state.sessions.length}
            sub="Active sessions"
            color="indigo"
          />
        </div>

        {activeAlerts.length > 0 && (
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Codicon className="text-red-500" name="alert" size="1rem" />
              Active Security Alerts
            </h3>
            <div className="space-y-1.5">
              {activeAlerts.slice(0, 5).map(alert => (
                <div className={cn('flex items-center gap-3 rounded-lg border px-3 py-2 text-xs', SEVERITY_BG[alert.severity])} key={alert.id}>
                  <Codicon
                    className={cn('shrink-0', RISK_COLORS[alert.riskLevel])}
                    name={alert.severity === 'critical' ? 'error' : 'warning'}
                    size="1rem"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="font-medium">{alert.title}</span>
                    <span className="ml-2 text-muted-foreground">{alert.message}</span>
                  </div>
                  <Badge className="shrink-0 text-[0.55rem]" variant="outline">{alert.category.replace(/_/g, ' ')}</Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Codicon name="checklist" size="1rem" />
            Pending Approvals
          </h3>
          {pendingApprovals.length === 0 ? (
            <div className="rounded-lg border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
              No pending approval requests
            </div>
          ) : (
            <div className="space-y-1.5">
              {pendingApprovals.slice(0, 5).map(req => (
                <div className="flex items-center gap-3 rounded-lg border px-3 py-2 text-xs" key={req.id}>
                  <Codicon className={cn('shrink-0', RISK_COLORS[req.riskLevel])} name="question" size="1rem" />
                  <div className="min-w-0 flex-1">
                    <span className="font-medium">{req.agentName}</span>
                    <span className="ml-2 text-muted-foreground">{req.action}</span>
                    <span className="ml-2 text-muted-foreground/60">{req.target}</span>
                  </div>
                  <Badge className="shrink-0 text-[0.55rem]" variant={req.riskLevel === 'critical' ? 'destructive' : req.riskLevel === 'high' ? 'warn' : 'outline'}>
                    {req.riskLevel}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Codicon name="server" size="1rem" />
            Running Sandboxes
          </h3>
          {runningSandboxes.length === 0 ? (
            <div className="rounded-lg border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
              No sandboxes are currently running
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
              {runningSandboxes.map(sb => (
                <div className="rounded-lg border px-3 py-2 text-xs" key={sb.id}>
                  <div className="flex items-center gap-2 font-medium">
                    <span className={cn('size-2 rounded-full', sb.status === 'running' ? 'bg-emerald-500' : 'bg-amber-500')} />
                    {sb.name}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-muted-foreground">
                    <Codicon name="symbol-misc" size="0.75rem" />
                    <span className="capitalize">{sb.mode}</span>
                    <span className="text-muted-foreground/40">&middot;</span>
                    <span className="capitalize">{sb.type}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <Separator />

        <div className="pb-4 text-center text-[0.6rem] text-muted-foreground">
          Security Center v{state.version} &middot; {state.zeroTrust ? 'Zero Trust enabled' : 'Standard security'} &middot; Last checked: {new Date().toLocaleTimeString()}
        </div>
      </div>
    </ScrollArea>
  )
}

const PERMISSION_DEFS = [
  { id: 'filesystem', icon: 'file-directory', label: 'Filesystem' },
  { id: 'network', icon: 'globe', label: 'Network' },
  { id: 'browser', icon: 'globe', label: 'Browser' },
  { id: 'clipboard', icon: 'clippy', label: 'Clipboard' },
  { id: 'terminal', icon: 'terminal', label: 'Terminal' },
  { id: 'docker', icon: 'container', label: 'Docker' },
  { id: 'python', icon: 'symbol-misc', label: 'Python' },
  { id: 'database', icon: 'database', label: 'Database' },
  { id: 'cloud', icon: 'cloud', label: 'Cloud' },
]

function StatCard({ icon, label, value, sub, color }: { icon: string; label: string; value: number; sub: string; color: string }) {
  const colorMap: Record<string, string> = {
    blue: 'text-blue-500 bg-blue-500/10',
    green: 'text-emerald-500 bg-emerald-500/10',
    amber: 'text-amber-500 bg-amber-500/10',
    red: 'text-red-500 bg-red-500/10',
    purple: 'text-purple-500 bg-purple-500/10',
    slate: 'text-slate-500 bg-slate-500/10',
    indigo: 'text-indigo-500 bg-indigo-500/10',
  }

  return (
    <div className="rounded-xl border border-(--ui-stroke-tertiary) p-4">
      <div className="flex items-center gap-2 text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
        <Codicon name={icon} size="0.875rem" />
        {label}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-2xl font-bold tabular-nums">{value}</span>
        <span className="text-xs text-muted-foreground">{sub}</span>
      </div>
    </div>
  )
}
