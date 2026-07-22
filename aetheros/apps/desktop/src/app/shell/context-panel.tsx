import { useStore } from '@nanostores/react'

import { Codicon } from '@/components/ui/codicon'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { $healthStatus, $systemStats, $tokenUsage } from '@/store/system'

export function ContextPanel() {
  const stats = useStore($systemStats)
  const health = useStore($healthStatus)
  const tokens = useStore($tokenUsage)

  return (
    <aside className="flex w-60 flex-col border-l border-(--ui-stroke-tertiary) bg-(--ui-sidebar-surface-background)">
      <div className="flex h-10 items-center border-b border-(--ui-stroke-tertiary) px-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-(--ui-text-tertiary)">Context</span>
      </div>
      <ScrollArea className="flex-1">
        <div className="space-y-3 p-3">
          <Section title="System">
            <StatRow icon="dashboard" label="CPU" value={stats ? `${stats.cpu}%` : '--'} />
            <StatRow
              icon="symbol-method"
              label="RAM"
              value={stats ? `${stats.memory.used}MB / ${stats.memory.total}MB` : '--'}
            />
            {stats?.gpu && (
              <StatRow icon="vm" label="GPU" value={`${stats.gpu.name} (${stats.gpu.percent}%)`} />
            )}
            <StatRow
              icon="check"
              label="Health"
              value={health?.overall ?? '--'}
              valueClass={
                health?.overall === 'healthy'
                  ? 'text-emerald-500'
                  : health?.overall === 'degraded'
                    ? 'text-amber-500'
                    : 'text-(--ui-text-tertiary)'
              }
            />
          </Section>

          <Separator />

          <Section title="Session">
            <StatRow icon="symbol-method" label="Tokens" value={`${tokens.input}↑ ${tokens.output}↓`} />
            <StatRow icon="server" label="Provider" value="Loading..." />
            <StatRow icon="repo" label="Workspace" value="~/" />
          </Section>

          <Separator />

          <Section title="Activity">
            <StatRow icon="checklist" label="Tasks" value="0" />
            <StatRow icon="sync" label="Sync" value="Idle" />
            <StatRow icon="lock" label="Security" value="Secure" />
          </Section>
        </div>
      </ScrollArea>
    </aside>
  )
}

function Section({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <div className="space-y-1">
      <h4 className="text-[0.625rem] font-semibold uppercase tracking-wider text-(--ui-text-tertiary)">{title}</h4>
      <div className="space-y-0.5">{children}</div>
    </div>
  )
}

function StatRow({
  icon,
  label,
  value,
  valueClass
}: {
  icon: string
  label: string
  value: string
  valueClass?: string
}) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <Codicon className="shrink-0 text-(--ui-text-tertiary)" name={icon as any} size="0.75rem" />
      <span className="text-(--ui-text-tertiary)">{label}</span>
      <span className={cn('ml-auto truncate font-mono text-[0.625rem]', valueClass)}>{value}</span>
    </div>
  )
}
