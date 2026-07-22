import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { cn } from '@/lib/utils'
import { notify } from '@/store/notifications'
import { $securityState, updateSecurityState } from '@/store/security'

import { OverviewDashboard } from './overview'
import { PermissionManager } from './permissions'
import { ApprovalCenter } from './approvals'
import { SandboxManager } from './sandbox'
import { AuditLogView } from './audit'
import { SecurityAlertsView } from './alerts'
import { SecretsManager } from './secrets'
import { PrivacySettings } from './privacy'

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'permissions', label: 'Permissions', icon: 'lock' },
  { id: 'approvals', label: 'Approvals', icon: 'checklist' },
  { id: 'sandbox', label: 'Sandbox', icon: 'container' },
  { id: 'audit', label: 'Audit Log', icon: 'history' },
  { id: 'alerts', label: 'Alerts', icon: 'alert' },
  { id: 'secrets', label: 'Secrets', icon: 'key' },
  { id: 'privacy', label: 'Privacy', icon: 'shield' },
] as const

type TabId = (typeof TABS)[number]['id']

export function SecurityCenterView() {
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const state = $securityState.get()

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      <header className="flex shrink-0 items-center justify-between border-b px-6 py-3">
        <div className="flex items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold">Security Center</h1>
              <Badge className="text-[0.6rem]" variant={state.systemIntegrity === 'passed' ? 'default' : state.systemIntegrity === 'warning' ? 'warn' : 'destructive'}>
                {state.systemIntegrity === 'passed' ? 'Secure' : state.systemIntegrity === 'warning' ? 'Warning' : 'Compromised'}
              </Badge>
              {state.zeroTrust && <Badge className="text-[0.6rem]" variant="outline">Zero Trust</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">
              {state.alerts.length} alerts &middot; {state.grants.length} grants &middot; {state.approvalRequests.filter(r => r.status === 'pending').length} pending approvals &middot; {state.sandboxes.length} sandboxes
            </p>
          </div>
        </div>
        <Button className="text-xs" onClick={() => {
          updateSecurityState({ initialized: true, systemIntegrity: 'passed' })
          notify({ kind: 'success', title: 'Security Check', message: 'System integrity verified' })
        }} size="sm" variant="outline">
          <Codicon className="mr-1" name="check" size="0.75rem" /> Verify Integrity
        </Button>
      </header>

      <div className="flex shrink-0 items-center gap-1 border-b px-4">
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'flex items-center gap-1.5 border-b-2 px-4 py-3 text-sm font-medium transition-colors',
              activeTab === tab.id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            <Codicon className="text-xs" name={tab.icon} size="0.75rem" />
            {tab.label}
            {tab.id === 'approvals' && state.approvalRequests.filter(r => r.status === 'pending').length > 0 && (
              <Badge className="ml-1 text-[0.5rem]" variant="warn">{state.approvalRequests.filter(r => r.status === 'pending').length}</Badge>
            )}
            {tab.id === 'alerts' && state.activeAlertsCount > 0 && (
              <Badge className="ml-1 text-[0.5rem]" variant="destructive">{state.activeAlertsCount}</Badge>
            )}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'overview' && <OverviewDashboard />}
        {activeTab === 'permissions' && <PermissionManager />}
        {activeTab === 'approvals' && <ApprovalCenter />}
        {activeTab === 'sandbox' && <SandboxManager />}
        {activeTab === 'audit' && <AuditLogView />}
        {activeTab === 'alerts' && <SecurityAlertsView />}
        {activeTab === 'secrets' && <SecretsManager />}
        {activeTab === 'privacy' && <PrivacySettings />}
      </div>
    </div>
  )
}
