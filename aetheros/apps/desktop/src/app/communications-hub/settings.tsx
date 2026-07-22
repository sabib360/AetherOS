import { useStore } from '@nanostores/react'
import { $communications, setPlatformStatus, updateAIConfig, updateNotificationConfig, updateSecurity } from '@/store/communications'
import type { CommsPlatformId } from '@/store/communications'
import { $contacts } from '@/store/communications-contacts'

const PLATFORM_NAMES: Record<string, string> = {
  telegram: 'Telegram', whatsapp: 'WhatsApp', discord: 'Discord',
  slack: 'Slack', gmail: 'Gmail', outlook: 'Outlook', teams: 'Microsoft Teams',
  signal: 'Signal', sms: 'SMS Gateway', webhook: 'Webhook', 'custom-rest': 'Custom REST API',
}

const PLATFORM_AUTH: Record<string, { method: string; description: string }> = {
  telegram: { method: 'Bot Token or Account', description: 'Connect via bot token from @BotFather or official account linking' },
  whatsapp: { method: 'Business API', description: 'Connect via WhatsApp Business API (official)' },
  discord: { method: 'Bot Token', description: 'Connect via Discord bot token from Developer Portal' },
  slack: { method: 'OAuth', description: 'Connect via Slack OAuth with required scopes' },
  gmail: { method: 'OAuth 2.0', description: 'Connect via Google OAuth with Gmail API scopes' },
  sms: { method: 'API Key', description: 'Connect via SMS gateway provider API key' },
}

export function CommsSettings() {
  const comms = useStore($communications)
  const contacts = useStore($contacts)

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Provider Accounts */}
        <section>
          <h2 className="mb-3 text-sm font-semibold">Connected Accounts</h2>
          <div className="space-y-2">
            {comms.platformConnections.map(pc => (
              <div key={pc.id} className="flex items-center justify-between rounded-lg border border-(--ui-stroke-tertiary) p-3">
                <div className="flex items-center gap-3">
                  <div className="flex size-8 items-center justify-center rounded-full" style={{ backgroundColor: pc.color + '20' }}>
                    <span className={`codicon codicon-${pc.icon} text-sm`} style={{ color: pc.color }} />
                  </div>
                  <div>
                    <p className="text-xs font-medium">{pc.name}</p>
                    <p className="text-[10px] text-(--ui-text-tertiary)">
                      {pc.connected ? `Connected • ${pc.messagesToday} msgs today` : 'Not connected'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {pc.connected ? (
                    <>
                      <span className={`flex items-center gap-1 text-[10px] ${pc.online ? 'text-green-500' : 'text-(--ui-text-tertiary)'}`}>
                        <span className="codicon codicon-primitive-dot" />
                        {pc.online ? 'Online' : 'Offline'}
                      </span>
                      <button onClick={() => setPlatformStatus(pc.id, false, false)} className="rounded-md bg-red-500/10 px-2.5 py-1 text-xs text-red-500">
                        Disconnect
                      </button>
                    </>
                  ) : (
                    <button onClick={() => setPlatformStatus(pc.id, true, true)} className="rounded-md bg-primary px-2.5 py-1 text-xs text-white">
                      Connect
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Auth Methods */}
        <section>
          <h2 className="mb-3 text-sm font-semibold">Authentication Methods</h2>
          <div className="space-y-2">
            {Object.entries(PLATFORM_AUTH).map(([id, auth]) => (
              <div key={id} className="rounded-lg border border-(--ui-stroke-tertiary) p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium">{PLATFORM_NAMES[id] || id}</p>
                    <p className="text-[10px] text-(--ui-text-tertiary)">{auth.method}</p>
                  </div>
                  <span className="text-[10px] text-(--ui-text-tertiary)">{auth.description}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* AI Config */}
        <section>
          <h2 className="mb-3 text-sm font-semibold">AI Processing</h2>
          <div className="space-y-3 rounded-lg border border-(--ui-stroke-tertiary) p-4">
            <ToggleRow
              label="Smart Suggestions"
              description="Suggest AI replies for incoming messages"
              checked={comms.aiConfig.smartSuggestions}
              onChange={v => updateAIConfig({ smartSuggestions: v })}
            />
            <ToggleRow
              label="Auto Reply"
              description="Automatically reply to messages based on rules"
              checked={comms.aiConfig.autoReply}
              onChange={v => updateAIConfig({ autoReply: v })}
            />
            <ToggleRow
              label="Sentiment Analysis"
              description="Detect message sentiment automatically"
              checked={comms.aiConfig.sentimentAnalysis}
              onChange={v => updateAIConfig({ sentimentAnalysis: v })}
            />
            <ToggleRow
              label="Priority Detection"
              description="Classify messages by urgency automatically"
              checked={comms.aiConfig.priorityDetection}
              onChange={v => updateAIConfig({ priorityDetection: v })}
            />
            <ToggleRow
              label="Task Extraction"
              description="Extract action items and tasks from messages"
              checked={comms.aiConfig.taskExtraction}
              onChange={v => updateAIConfig({ taskExtraction: v })}
            />
            <ToggleRow
              label="Summarize Enabled"
              description="Generate conversation summaries"
              checked={comms.aiConfig.summarizeEnabled}
              onChange={v => updateAIConfig({ summarizeEnabled: v })}
            />
          </div>
        </section>

        {/* Notifications */}
        <section>
          <h2 className="mb-3 text-sm font-semibold">Notification Preferences</h2>
          <div className="space-y-3 rounded-lg border border-(--ui-stroke-tertiary) p-4">
            <ToggleRow
              label="Desktop Notifications"
              description="Show desktop notifications for new messages"
              checked={comms.notificationConfig.desktopNotifications}
              onChange={v => updateNotificationConfig({ desktopNotifications: v })}
            />
            <ToggleRow
              label="Sound"
              description="Play notification sounds"
              checked={comms.notificationConfig.soundEnabled}
              onChange={v => updateNotificationConfig({ soundEnabled: v })}
            />
            <ToggleRow
              label="Do Not Disturb"
              description="Silence all notifications"
              checked={comms.notificationConfig.doNotDisturb}
              onChange={v => updateNotificationConfig({ doNotDisturb: v })}
            />
            <ToggleRow
              label="Priority Mode"
              description="Only show high priority and urgent notifications"
              checked={comms.notificationConfig.priorityMode}
              onChange={v => updateNotificationConfig({ priorityMode: v })}
            />
          </div>
        </section>

        {/* Security */}
        <section>
          <h2 className="mb-3 text-sm font-semibold">Security & Privacy</h2>
          <div className="space-y-3 rounded-lg border border-(--ui-stroke-tertiary) p-4">
            <ToggleRow
              label="Encrypted Token Storage"
              description="Encrypt stored OAuth tokens and credentials"
              checked={comms.security.encryptedTokens}
              onChange={v => updateSecurity({ encryptedTokens: v })}
            />
            <ToggleRow
              label="Credential Vault"
              description="Use system credential vault for password storage"
              checked={comms.security.credentialVault}
              onChange={v => updateSecurity({ credentialVault: v })}
            />
            <ToggleRow
              label="Permission Manager"
              description="Require permission checks for sensitive operations"
              checked={comms.security.permissionManager}
              onChange={v => updateSecurity({ permissionManager: v })}
            />
            <ToggleRow
              label="Audit Log"
              description="Log all communications activity for review"
              checked={comms.security.auditLog}
              onChange={v => updateSecurity({ auditLog: v })}
            />
          </div>
        </section>

        {/* Data */}
        <section>
          <h2 className="mb-3 text-sm font-semibold">Data Management</h2>
          <div className="space-y-2 rounded-lg border border-(--ui-stroke-tertiary) p-4">
            <p className="text-xs text-(--ui-text-tertiary)">
              {comms.messages.length} messages stored | {comms.conversations.length} conversations | {contacts.contacts.length} contacts
            </p>
            <div className="flex gap-2">
              <button className="rounded-md bg-(--ui-bg-quaternary) px-3 py-1.5 text-xs text-(--ui-text-tertiary) hover:text-foreground">
                Export Data
              </button>
              <button className="rounded-md bg-red-500/10 px-3 py-1.5 text-xs text-red-500 hover:bg-red-500/20">
                Clear All Data
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

function ToggleRow({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium">{label}</p>
        <p className="text-[10px] text-(--ui-text-tertiary)">{description}</p>
      </div>
      <label className="relative ml-3 inline-flex cursor-pointer items-center">
        <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="peer sr-only" />
        <div className="h-4 w-7 rounded-full bg-(--ui-bg-quaternary) after:absolute after:left-[2px] after:top-[2px] after:size-3 after:rounded-full after:bg-white after:transition-all peer-checked:bg-primary peer-checked:after:translate-x-full" />
      </label>
    </div>
  )
}
