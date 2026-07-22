import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { notify } from '@/store/notifications'
import {
  type SecurityAlert,
  type AlertCategory,
  type AlertSeverity,
  acknowledgeAlert,
  resolveAlert,
} from '@/store/security'

const SEVERITY_COLORS: Record<AlertSeverity, string> = {
  info: 'bg-blue-500/10 text-blue-600',
  warning: 'bg-amber-500/10 text-amber-600',
  error: 'bg-orange-500/10 text-orange-600',
  critical: 'bg-red-500/10 text-red-600',
}

const SEVERITY_ICONS: Record<AlertSeverity, string> = {
  info: 'info',
  warning: 'warning',
  error: 'error',
  critical: 'error',
}

const CATEGORY_LABELS: Record<AlertCategory, string> = {
  'repeated-failures': 'Repeated Failures',
  'suspicious-tool-usage': 'Suspicious Tool Usage',
  'unexpected-network': 'Unexpected Network Access',
  'permission-escalation': 'Permission Escalation',
  'untrusted-plugin': 'Untrusted Plugin',
  'invalid-signature': 'Invalid Signature',
  'credential-failure': 'Credential Failure',
  'brute-force': 'Brute Force',
  'abnormal-activity': 'Abnormal Activity',
}

function generateSampleAlerts(): SecurityAlert[] {
  return [
    {
      id: 'alert-1',
      timestamp: new Date(Date.now() - 300000).toISOString(),
      severity: 'critical',
      category: 'untrusted-plugin',
      title: 'Untrusted Plugin Detected',
      message: 'Plugin "system-tools-extra" has an invalid signature and is not from a trusted publisher',
      source: 'Plugin Manager',
      sourceId: 'plugin-system-tools',
      acknowledged: false,
      resolved: false,
      riskLevel: 'critical',
      count: 1,
    },
    {
      id: 'alert-2',
      timestamp: new Date(Date.now() - 600000).toISOString(),
      severity: 'warning',
      category: 'repeated-failures',
      title: 'Repeated Permission Denials',
      message: 'Agent "Code Assistant" was denied file write access 5 times in the last 10 minutes',
      source: 'Permission System',
      sourceId: 'agent-code',
      acknowledged: false,
      resolved: false,
      riskLevel: 'medium',
      count: 5,
    },
    {
      id: 'alert-3',
      timestamp: new Date(Date.now() - 1800000).toISOString(),
      severity: 'warning',
      category: 'unexpected-network',
      title: 'Unexpected Network Access',
      message: 'Plugin "weather-widget" attempted to connect to an external IP not in its allowlist',
      source: 'Network Monitor',
      sourceId: 'plugin-weather',
      acknowledged: false,
      resolved: false,
      riskLevel: 'high',
      count: 3,
    },
    {
      id: 'alert-4',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      severity: 'info',
      category: 'credential-failure',
      title: 'Credential Authentication Failed',
      message: 'GitHub API token authentication failed — token may be expired or revoked',
      source: 'Credential Manager',
      sourceId: 'cred-github',
      acknowledged: true,
      resolved: false,
      riskLevel: 'medium',
      count: 1,
    },
    {
      id: 'alert-5',
      timestamp: new Date(Date.now() - 7200000).toISOString(),
      severity: 'error',
      category: 'permission-escalation',
      title: 'Permission Escalation Attempt',
      message: 'MCP Server "postgres-db" attempted to access files outside its permitted scope',
      source: 'Sandbox',
      sourceId: 'mcp-postgres',
      acknowledged: false,
      resolved: false,
      riskLevel: 'high',
      count: 2,
    },
    {
      id: 'alert-6',
      timestamp: new Date(Date.now() - 14400000).toISOString(),
      severity: 'critical',
      category: 'brute-force',
      title: 'Brute Force Detection',
      message: 'Multiple failed authentication attempts detected from IP 203.0.113.42',
      source: 'Auth System',
      sourceId: 'auth-brute',
      acknowledged: false,
      resolved: false,
      riskLevel: 'critical',
      count: 23,
    },
    {
      id: 'alert-7',
      timestamp: new Date(Date.now() - 28800000).toISOString(),
      severity: 'warning',
      category: 'abnormal-activity',
      title: 'Abnormal File Activity',
      message: 'Rapid file deletion detected in project directory — 15 files deleted in 2 seconds',
      source: 'File Monitor',
      sourceId: 'agent-default',
      acknowledged: false,
      resolved: false,
      riskLevel: 'high',
      count: 15,
    },
    {
      id: 'alert-8',
      timestamp: new Date(Date.now() - 86400000).toISOString(),
      severity: 'info',
      category: 'invalid-signature',
      title: 'Package Signature Verification Failed',
      message: 'Python package "pycryptodomex" failed signature verification during installation',
      source: 'Package Manager',
      sourceId: 'pip-install',
      acknowledged: true,
      resolved: true,
      riskLevel: 'medium',
      count: 1,
    },
  ]
}

const SAMPLE_ALERTS = generateSampleAlerts()

export function SecurityAlertsView() {
  const [alerts, setAlerts] = useState<SecurityAlert[]>(SAMPLE_ALERTS)
  const [severityFilter, setSeverityFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [showResolved, setShowResolved] = useState(false)

  const filteredAlerts = useMemo(() => {
    return alerts.filter(a => {
      if (severityFilter !== 'all' && a.severity !== severityFilter) return false
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false
      if (!showResolved && a.resolved) return false
      return true
    })
  }, [alerts, severityFilter, categoryFilter, showResolved])

  const handleAcknowledge = (id: string) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, acknowledged: true } : a))
    acknowledgeAlert(id)
    notify({ kind: 'info', title: 'Alert Acknowledged', message: 'Alert has been acknowledged' })
  }

  const handleResolve = (id: string) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, resolved: true, acknowledged: true } : a))
    resolveAlert(id)
    notify({ kind: 'success', title: 'Alert Resolved', message: 'Alert has been marked as resolved' })
  }

  const unacknowledgedCount = alerts.filter(a => !a.acknowledged && !a.resolved).length
  const categories = [...new Set(alerts.map(a => a.category))]

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-(--ui-stroke-tertiary) px-4 py-2">
        <Select onValueChange={v => setSeverityFilter(v)} value={severityFilter}>
          <SelectTrigger className="h-7 w-32 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severity</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="error">Error</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
            <SelectItem value="info">Info</SelectItem>
          </SelectContent>
        </Select>
        <Select onValueChange={v => setCategoryFilter(v)} value={categoryFilter}>
          <SelectTrigger className="h-7 w-44 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map(c => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <input
            checked={showResolved}
            className="size-3"
            onChange={e => setShowResolved(e.target.checked)}
            type="checkbox"
          />
          Show resolved
        </label>
        <div className="ml-auto text-xs text-muted-foreground">
          {unacknowledgedCount > 0 && <Badge className="mr-2 text-[0.55rem]" variant="destructive">{unacknowledgedCount} unacknowledged</Badge>}
          {filteredAlerts.length} alerts
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-1.5 p-4">
          {filteredAlerts.map(alert => (
            <div
              className={cn(
                'flex items-start gap-3 rounded-lg border px-4 py-3 text-xs transition-colors',
                SEVERITY_COLORS[alert.severity],
                alert.resolved && 'opacity-60'
              )}
              key={alert.id}
            >
              <Codicon
                className={cn('mt-0.5 shrink-0', alert.severity === 'critical' || alert.severity === 'error' ? 'text-red-500' : 'text-amber-500')}
                name={SEVERITY_ICONS[alert.severity]}
                size="1rem"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{alert.title}</span>
                  {alert.count > 1 && <Badge className="text-[0.5rem]" variant="muted">{alert.count}x</Badge>}
                  {alert.resolved && <Badge className="text-[0.5rem]" variant="default">Resolved</Badge>}
                  {!alert.acknowledged && !alert.resolved && <Badge className="text-[0.5rem]" variant="warn">New</Badge>}
                </div>
                <p className="mt-0.5 text-muted-foreground">{alert.message}</p>
                <div className="mt-1 flex items-center gap-2 text-[0.6rem] text-muted-foreground/60">
                  <span className="capitalize">{alert.category.replace(/_/g, ' ')}</span>
                  <span>&middot;</span>
                  <span>{alert.source}</span>
                  <span>&middot;</span>
                  <span>{new Date(alert.timestamp).toLocaleString()}</span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {!alert.acknowledged && !alert.resolved && (
                  <Button className="text-xs" onClick={() => handleAcknowledge(alert.id)} size="sm" variant="ghost">
                    Acknowledge
                  </Button>
                )}
                {!alert.resolved && (
                  <Button className="text-xs" onClick={() => handleResolve(alert.id)} size="sm" variant="ghost">
                    Resolve
                  </Button>
                )}
              </div>
            </div>
          ))}
          {filteredAlerts.length === 0 && (
            <div className="px-4 py-12 text-center text-xs text-muted-foreground">
              <Codicon className="mx-auto mb-2 text-muted-foreground/40" name="check" size="2rem" />
              No alerts match your filters
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
