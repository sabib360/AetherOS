import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { ScrollArea } from '@/components/ui/scroll-area'
import { SearchField } from '@/components/ui/search-field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { notify } from '@/store/notifications'
import {
  type AuditEntry,
  type AuditEventType,
  type RiskLevel,
} from '@/store/security'

const EVENT_TYPE_LABELS: Record<AuditEventType, string> = {
  'permission-granted': 'Permission Granted',
  'permission-denied': 'Permission Denied',
  'permission-approved': 'Permission Approved',
  'sandbox-created': 'Sandbox Created',
  'sandbox-destroyed': 'Sandbox Destroyed',
  'sandbox-violation': 'Sandbox Violation',
  'agent-execution': 'Agent Execution',
  'plugin-execution': 'Plugin Execution',
  'mcp-execution': 'MCP Execution',
  'network-access': 'Network Access',
  'filesystem-access': 'Filesystem Access',
  'secret-access': 'Secret Access',
  'device-registered': 'Device Registered',
  'device-revoked': 'Device Revoked',
  'session-expired': 'Session Expired',
  'privacy-mode-changed': 'Privacy Mode Changed',
  'threat-detected': 'Threat Detected',
  'credential-accessed': 'Credential Accessed',
}

const RESULT_COLORS: Record<string, string> = {
  success: 'text-emerald-500',
  failure: 'text-red-500',
  blocked: 'text-amber-500',
}

const RISK_BG: Record<string, string> = {
  low: 'bg-emerald-500/10',
  medium: 'bg-amber-500/10',
  high: 'bg-orange-500/10',
  critical: 'bg-red-500/10',
}

function generateSampleAuditEntries(count: number): AuditEntry[] {
  const entries: AuditEntry[] = []
  const agents = ['Default Agent', 'Code Assistant', 'Research Agent', 'Filesystem Plugin', 'GitHub MCP', 'Backup Workflow']
  const tools = ['read_file', 'write_file', 'terminal', 'web_search', 'browser_navigate', 'docker_exec', 'git_push', 'npm_install', 'pip_install', 'file_delete']
  const targets = ['/home/user/projects/app/main.py', 'github.com/user/repo.git', 'registry.npmjs.org', 'api.openai.com', '/tmp/build/output.js', 'localhost:5432']
  const events: AuditEventType[] = ['permission-granted', 'permission-denied', 'agent-execution', 'plugin-execution', 'network-access', 'filesystem-access', 'mcp-execution', 'sandbox-violation']
  const results = ['success', 'success', 'success', 'success', 'success', 'failure', 'blocked'] as const
  const riskLevels: RiskLevel[] = ['low', 'medium', 'high', 'critical']

  for (let i = 0; i < count; i++) {
    const timestamp = new Date(Date.now() - i * 60000 * Math.random() * 60)
    entries.push({
      id: `audit-${i}`,
      timestamp: timestamp.toISOString(),
      agentName: agents[Math.floor(Math.random() * agents.length)]!,
      userId: 'user-default',
      deviceId: 'device-current',
      eventType: events[Math.floor(Math.random() * events.length)]!,
      action: 'execute',
      toolName: tools[Math.floor(Math.random() * tools.length)]!,
      target: targets[Math.floor(Math.random() * targets.length)]!,
      result: results[Math.floor(Math.random() * results.length)]!,
      riskLevel: riskLevels[Math.floor(Math.random() * riskLevels.length)]!,
      approvalRequired: Math.random() > 0.7,
      approvalStatus: Math.random() > 0.5 ? 'approved' : 'none',
      error: null,
      metadata: {},
    })
  }
  return entries
}

const SAMPLE_ENTRIES = generateSampleAuditEntries(500)

export function AuditLogView() {
  const [entries] = useState<AuditEntry[]>(SAMPLE_ENTRIES)
  const [searchQuery, setSearchQuery] = useState('')
  const [eventFilter, setEventFilter] = useState<string>('all')
  const [riskFilter, setRiskFilter] = useState<string>('all')
  const [visibleCount, setVisibleCount] = useState(100)

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return entries.filter(e => {
      if (q && !e.agentName.toLowerCase().includes(q) && !e.toolName.toLowerCase().includes(q) && !e.target.toLowerCase().includes(q)) return false
      if (eventFilter !== 'all' && e.eventType !== eventFilter) return false
      if (riskFilter !== 'all' && e.riskLevel !== riskFilter) return false
      return true
    })
  }, [entries, searchQuery, eventFilter, riskFilter])

  const visibleEntries = filteredEntries.slice(0, visibleCount)
  const eventTypes = [...new Set(entries.map(e => e.eventType))]

  const handleExport = () => {
    const json = JSON.stringify(filteredEntries.slice(0, 1000), null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-log-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
    notify({ kind: 'success', title: 'Audit Log Exported', message: `${Math.min(filteredEntries.length, 1000)} entries exported` })
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-(--ui-stroke-tertiary) px-4 py-2">
        <SearchField
          containerClassName="w-64"
          onChange={setSearchQuery}
          placeholder="Search audit log..."
          value={searchQuery}
        />
        <Select onValueChange={v => setEventFilter(v)} value={eventFilter}>
          <SelectTrigger className="h-7 w-40 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Events</SelectItem>
            {eventTypes.map(t => <SelectItem key={t} value={t}>{EVENT_TYPE_LABELS[t]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select onValueChange={v => setRiskFilter(v)} value={riskFilter}>
          <SelectTrigger className="h-7 w-28 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Risk</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
          </SelectContent>
        </Select>
        <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <span>{filteredEntries.length} entries</span>
          <Button className="text-xs" onClick={handleExport} size="sm" variant="outline">
            <Codicon className="mr-1" name="export" size="0.75rem" /> Export
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="divide-y divide-(--ui-stroke-tertiary)">
          {visibleEntries.map(entry => (
            <div className={cn('flex items-start gap-3 px-4 py-2 text-xs hover:bg-accent/30', RISK_BG[entry.riskLevel])} key={entry.id}>
              <div className="shrink-0 text-[0.55rem] text-muted-foreground tabular-nums">
                {new Date(entry.timestamp).toLocaleTimeString()}
              </div>
              <Badge className={cn('shrink-0 text-[0.5rem]', RESULT_COLORS[entry.result])} variant="muted">
                {entry.result}
              </Badge>
              <span className="shrink-0 font-medium">{entry.agentName}</span>
              <span className="shrink-0 text-muted-foreground">{EVENT_TYPE_LABELS[entry.eventType]}</span>
              <span className="shrink-0 font-mono text-muted-foreground/60">{entry.toolName}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{entry.target}</span>
              {entry.approvalRequired && (
                <Badge className="shrink-0 text-[0.5rem]" variant={entry.approvalStatus === 'approved' ? 'default' : 'outline'}>
                  {entry.approvalStatus}
                </Badge>
              )}
            </div>
          ))}
          {visibleEntries.length === 0 && (
            <div className="px-4 py-12 text-center text-xs text-muted-foreground">No audit entries match your filters</div>
          )}
        </div>
        {visibleCount < filteredEntries.length && (
          <div className="flex justify-center px-4 py-3">
            <Button className="text-xs" onClick={() => setVisibleCount(v => v + 100)} size="sm" variant="outline">
              Load More ({filteredEntries.length - visibleCount} remaining)
            </Button>
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
