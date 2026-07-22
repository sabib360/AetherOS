import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { SearchField } from '@/components/ui/search-field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { notify } from '@/store/notifications'
import {
  type ApprovalRequest,
  type RiskLevel,
  resolveApprovalRequest,
} from '@/store/security'

const RISK_COLORS: Record<string, string> = {
  low: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600',
  medium: 'bg-amber-500/10 border-amber-500/30 text-amber-600',
  high: 'bg-orange-500/10 border-orange-500/30 text-orange-600',
  critical: 'bg-red-500/10 border-red-500/30 text-red-600',
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600',
  approved: 'bg-emerald-500/10 text-emerald-600',
  denied: 'bg-red-500/10 text-red-600',
  expired: 'bg-muted-foreground/10 text-muted-foreground',
}

const SAMPLE_REQUESTS: ApprovalRequest[] = [
  {
    id: 'req-1',
    agentName: 'Default Agent',
    agentId: 'agent-default',
    action: 'Write File',
    reason: 'Save generated code to project directory',
    target: '/home/user/projects/app/main.py',
    riskLevel: 'medium',
    affectedFiles: ['/home/user/projects/app/main.py'],
    command: '',
    networkDestination: '',
    timestamp: new Date(Date.now() - 30000).toISOString(),
    status: 'pending',
  },
  {
    id: 'req-2',
    agentName: 'Code Assistant',
    agentId: 'agent-code',
    action: 'Execute Command',
    reason: 'Install npm dependencies for the project',
    target: 'npm install',
    riskLevel: 'high',
    affectedFiles: [],
    command: 'npm install express react typescript',
    networkDestination: 'registry.npmjs.org',
    timestamp: new Date(Date.now() - 120000).toISOString(),
    status: 'pending',
  },
  {
    id: 'req-3',
    agentName: 'Research Agent',
    agentId: 'agent-research',
    action: 'Network Access',
    reason: 'Fetch latest research papers from arXiv',
    target: 'export.arxiv.org',
    riskLevel: 'low',
    affectedFiles: [],
    command: '',
    networkDestination: 'export.arxiv.org:443',
    timestamp: new Date(Date.now() - 300000).toISOString(),
    status: 'pending',
  },
  {
    id: 'req-4',
    agentName: 'Filesystem Plugin',
    agentId: 'plugin-filesystem',
    action: 'Delete File',
    reason: 'Clean up temporary build artifacts',
    target: '/home/user/projects/app/dist/',
    riskLevel: 'high',
    affectedFiles: ['/home/user/projects/app/dist/output.js', '/home/user/projects/app/dist/bundle.js'],
    command: '',
    networkDestination: '',
    timestamp: new Date(Date.now() - 600000).toISOString(),
    status: 'pending',
  },
  {
    id: 'req-5',
    agentName: 'GitHub MCP',
    agentId: 'mcp-github',
    action: 'Git Push',
    reason: 'Push committed changes to remote repository',
    target: 'github.com/user/repo.git',
    riskLevel: 'medium',
    affectedFiles: [],
    command: '',
    networkDestination: 'github.com:22',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    status: 'pending',
  },
  {
    id: 'req-6',
    agentName: 'Default Agent',
    agentId: 'agent-default',
    action: 'Container Create',
    reason: 'Spin up test environment in Docker',
    target: 'docker run node:18',
    riskLevel: 'critical',
    affectedFiles: [],
    command: 'docker run --rm -v /home/user/projects:/workspace node:18 npm test',
    networkDestination: 'Docker socket',
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    status: 'denied',
  },
]

export function ApprovalCenter() {
  const [requests, setRequests] = useState<ApprovalRequest[]>(SAMPLE_REQUESTS)
  const [searchQuery, setSearchQuery] = useState('')
  const [riskFilter, setRiskFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequest | null>(null)
  const [showDetail, setShowDetail] = useState(false)

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return requests.filter(r => {
      if (q && !r.agentName.toLowerCase().includes(q) && !r.action.toLowerCase().includes(q) && !r.target.toLowerCase().includes(q)) return false
      if (riskFilter !== 'all' && r.riskLevel !== riskFilter) return false
      if (statusFilter !== 'all' && r.status !== statusFilter) return false
      return true
    })
  }, [requests, searchQuery, riskFilter, statusFilter])

  const pendingCount = requests.filter(r => r.status === 'pending').length

  const handleApprove = (id: string) => {
    setRequests(prev => prev.map(r => r.id === id ? { ...r, status: 'approved' as const } : r))
    resolveApprovalRequest(id, 'approved')
    notify({ kind: 'success', title: 'Request Approved', message: 'The action has been approved' })
  }

  const handleDeny = (id: string) => {
    setRequests(prev => prev.map(r => r.id === id ? { ...r, status: 'denied' as const } : r))
    resolveApprovalRequest(id, 'denied')
    notify({ kind: 'info', title: 'Request Denied', message: 'The action has been blocked' })
  }

  const handleAllowOnce = (id: string) => {
    handleApprove(id)
  }

  const handleAllowSession = (id: string) => {
    handleApprove(id)
    notify({ kind: 'success', title: 'Session Approval', message: 'All similar requests allowed for this session' })
  }

  const handleAlwaysAllow = (id: string) => {
    handleApprove(id)
    notify({ kind: 'success', title: 'Permanent Approval', message: 'Permission granted permanently' })
  }

  return (
    <div className="flex h-full">
      <div className="w-80 shrink-0 border-r border-(--ui-stroke-tertiary) p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Approval Requests</span>
            {pendingCount > 0 && <Badge className="text-[0.55rem]" variant="warn">{pendingCount} pending</Badge>}
          </div>
          <SearchField
            containerClassName="w-full"
            onChange={setSearchQuery}
            placeholder="Search requests..."
            value={searchQuery}
          />
          <div className="flex gap-2">
            <Select onValueChange={v => setRiskFilter(v)} value={riskFilter}>
              <SelectTrigger className="h-7 flex-1 text-xs">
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
            <Select onValueChange={v => setStatusFilter(v)} value={statusFilter}>
              <SelectTrigger className="h-7 flex-1 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="denied">Denied</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-0.5">
            {filteredRequests.map(req => (
              <button
                className={cn(
                  'flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors',
                  selectedRequest?.id === req.id ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'
                )}
                key={req.id}
                onClick={() => { setSelectedRequest(req); setShowDetail(true) }}
                type="button"
              >
                <span className={cn('mt-0.5 size-2 shrink-0 rounded-full', req.riskLevel === 'critical' ? 'bg-red-500' : req.riskLevel === 'high' ? 'bg-orange-500' : req.riskLevel === 'medium' ? 'bg-amber-500' : 'bg-emerald-500')} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium">{req.agentName}</span>
                    <Badge className={cn('text-[0.5rem]', STATUS_COLORS[req.status])} variant="muted">{req.status}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">{req.action}</div>
                  <div className="mt-0.5 truncate text-[0.6rem] text-muted-foreground/60">{req.target}</div>
                </div>
              </button>
            ))}
            {filteredRequests.length === 0 && (
              <div className="px-2 py-6 text-center text-xs text-muted-foreground">
                No approval requests found
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="min-w-0 flex-1 overflow-y-auto p-4">
        {selectedRequest ? (
          <DetailView
            request={selectedRequest}
            onApprove={() => { handleApprove(selectedRequest.id); setShowDetail(false) }}
            onDeny={() => { handleDeny(selectedRequest.id); setShowDetail(false) }}
            onAllowOnce={() => { handleAllowOnce(selectedRequest.id); setShowDetail(false) }}
            onAllowSession={() => { handleAllowSession(selectedRequest.id); setShowDetail(false) }}
            onAlwaysAllow={() => { handleAlwaysAllow(selectedRequest.id); setShowDetail(false) }}
          />
        ) : (
          <div className="grid min-h-52 place-items-center text-center">
            <div>
              <Codicon className="text-muted-foreground/40" name="checklist" size="2rem" />
              <div className="mt-2 text-sm font-medium text-muted-foreground">Select a request</div>
              <div className="mt-1 text-xs text-muted-foreground/60">Choose an approval request to review details</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function DetailView({
  request,
  onApprove,
  onDeny,
  onAllowOnce,
  onAllowSession,
  onAlwaysAllow,
}: {
  request: ApprovalRequest
  onApprove: () => void
  onDeny: () => void
  onAllowOnce: () => void
  onAllowSession: () => void
  onAlwaysAllow: () => void
}) {
  const isPending = request.status === 'pending'

  return (
    <div className="space-y-4">
      <div className={cn('rounded-xl border-2 p-4', RISK_COLORS[request.riskLevel])}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Codicon
              className={request.riskLevel === 'critical' || request.riskLevel === 'high' ? 'text-red-500' : 'text-amber-500'}
              name={request.riskLevel === 'critical' ? 'error' : 'warning'}
              size="1.25rem"
            />
            <div>
              <h3 className="text-lg font-semibold">{request.action}</h3>
              <p className="text-xs text-muted-foreground">Requested by <strong>{request.agentName}</strong></p>
            </div>
          </div>
          <Badge className={cn('text-[0.6rem] uppercase', RISK_COLORS[request.riskLevel])} variant="outline">
            {request.riskLevel} Risk
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-(--ui-stroke-tertiary) px-4 py-3">
          <div className="text-[0.6rem] font-medium uppercase tracking-wider text-muted-foreground">Target</div>
          <div className="mt-1 truncate text-sm font-mono">{request.target}</div>
        </div>
        <div className="rounded-xl border border-(--ui-stroke-tertiary) px-4 py-3">
          <div className="text-[0.6rem] font-medium uppercase tracking-wider text-muted-foreground">Status</div>
          <div className="mt-1 flex items-center gap-1.5 text-sm font-medium capitalize">
            <span className={cn('size-2 rounded-full', request.status === 'approved' ? 'bg-emerald-500' : request.status === 'denied' ? 'bg-red-500' : 'bg-amber-500')} />
            {request.status}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-(--ui-stroke-tertiary) px-4 py-3">
        <div className="text-[0.6rem] font-medium uppercase tracking-wider text-muted-foreground">Reason</div>
        <div className="mt-1 text-sm">{request.reason}</div>
      </div>

      {request.affectedFiles.length > 0 && (
        <div className="rounded-xl border border-(--ui-stroke-tertiary) px-4 py-3">
          <div className="text-[0.6rem] font-medium uppercase tracking-wider text-muted-foreground">Affected Files</div>
          <div className="mt-1 space-y-1">
            {request.affectedFiles.map((f, i) => (
              <div className="font-mono text-xs" key={i}>{f}</div>
            ))}
          </div>
        </div>
      )}

      {request.command && (
        <div className="rounded-xl border border-(--ui-stroke-tertiary) px-4 py-3">
          <div className="text-[0.6rem] font-medium uppercase tracking-wider text-muted-foreground">Command</div>
          <pre className="mt-1 overflow-x-auto rounded bg-muted/30 p-2 text-xs font-mono">{request.command}</pre>
        </div>
      )}

      {request.networkDestination && (
        <div className="rounded-xl border border-(--ui-stroke-tertiary) px-4 py-3">
          <div className="text-[0.6rem] font-medium uppercase tracking-wider text-muted-foreground">Network Destination</div>
          <div className="mt-1 font-mono text-xs">{request.networkDestination}</div>
        </div>
      )}

      <div className="rounded-xl border border-(--ui-stroke-tertiary) px-4 py-3">
        <div className="text-[0.6rem] font-medium uppercase tracking-wider text-muted-foreground">Timestamp</div>
        <div className="mt-1 text-xs">{new Date(request.timestamp).toLocaleString()}</div>
      </div>

      {isPending && (
        <div className="flex flex-wrap items-center gap-2">
          <Button className="text-xs" onClick={onAllowOnce} size="sm">
            <Codicon className="mr-1" name="check" size="0.75rem" /> Allow Once
          </Button>
          <Button className="text-xs" onClick={onAllowSession} size="sm" variant="secondary">
            <Codicon className="mr-1" name="clock" size="0.75rem" /> Allow Session
          </Button>
          <Button className="text-xs" onClick={onAlwaysAllow} size="sm" variant="outline">
            <Codicon className="mr-1" name="lock" size="0.75rem" /> Always Allow
          </Button>
          <Button className="ml-auto text-xs" onClick={onDeny} size="sm" variant="destructive">
            <Codicon className="mr-1" name="x" size="0.75rem" /> Deny
          </Button>
        </div>
      )}
    </div>
  )
}
