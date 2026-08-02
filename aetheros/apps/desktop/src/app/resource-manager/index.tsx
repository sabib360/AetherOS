import { useStore } from '@nanostores/react'
import { useCallback, useEffect, useMemo, useRef } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { Switch } from '@/components/ui/switch'
import { PageDescription, PageHeader, PageShell, PageTitle } from '@/app/page-shell'
import { useI18n } from '@/i18n'
import {
  Activity,
  AlertTriangle,
  Cpu,
  Globe as Network,
  Monitor,
  Monitor as HardDrive,
  Save,
  Trash2
} from '@/lib/icons'
import { cn } from '@/lib/utils'
import { notify } from '@/store/notifications'
import {
  $resourceManager,
  addAlert,
  setDisks,
  setMonitoringActive,
  setNetwork,
  setProcesses,
  setResourceTab,
  updateMetric
} from '@/store/resource-manager'

function randBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export function ResourceManagerView() {
  const { t } = useI18n()
  const state = useStore($resourceManager)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (state.monitoringActive) {
      pollRef.current = setInterval(() => {
        const cpu = randBetween(5, 85)
        const mem = randBetween(30, 92)
        const gpu = randBetween(0, 75)
        const disk = randBetween(40, 88)
        updateMetric('cpu', cpu)
        updateMetric('memory', mem)
        updateMetric('gpu', gpu)
        updateMetric('disk', disk)

        if (cpu > 85) addAlert({ id: `alert-${Date.now()}`, metric: 'cpu', message: 'CPU usage critically high', timestamp: Date.now(), severity: 'critical' })
        if (mem > 90) addAlert({ id: `alert-${Date.now()}`, metric: 'memory', message: 'Memory usage critically high', timestamp: Date.now(), severity: 'critical' })

        setProcesses([
          { id: 'p1', name: 'aetheros-gateway', pid: 1234, cpu: randBetween(0, 10), memory: randBetween(50, 200), status: 'running' },
          { id: 'p2', name: 'aetheros-scheduler', pid: 1235, cpu: randBetween(0, 5), memory: randBetween(20, 60), status: 'running' },
          { id: 'p3', name: 'plugin-host', pid: 1236, cpu: randBetween(1, 15), memory: randBetween(100, 300), status: 'running' },
          { id: 'p4', name: 'sync-engine', pid: 1237, cpu: randBetween(0, 3), memory: randBetween(30, 80), status: 'running' }
        ])
        setDisks([
          { mount: '/', total: 500, used: randBetween(100, 400), percent: randBetween(30, 85) },
          { mount: '/home', total: 1000, used: randBetween(200, 700), percent: randBetween(20, 70) }
        ])
        setNetwork({ rx: randBetween(1, 50), tx: randBetween(1, 20), connections: randBetween(5, 30) })
      }, 2000)
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [state.monitoringActive])

  const tabs = [
    { id: 'overview' as const, icon: Monitor, label: 'Overview' },
    { id: 'processes' as const, icon: Cpu, label: 'Processes' },
    { id: 'disks' as const, icon: HardDrive, label: 'Disks' },
    { id: 'network' as const, icon: Network, label: 'Network' }
  ]

  return (
    <PageShell
      header={
        <PageHeader className="w-full">
          <div>
            <PageTitle>Resource Manager</PageTitle>
            <PageDescription>Live monitoring of system resources and processes</PageDescription>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Switch checked={state.monitoringActive} onCheckedChange={setMonitoringActive} />
              Live
            </label>
            <Button
              className="text-muted-foreground"
              onClick={() => { notify({ kind: 'success', title: 'Resources', message: 'Alerts cleared' }) }}
              size="icon-xs"
              variant="ghost"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </PageHeader>
      }
    >
      <div className="flex h-full flex-col gap-0">
        <div className="flex shrink-0 items-center gap-1 border-b border-(--ui-stroke-tertiary)">
          {tabs.map(tab => {
            const Icon = tab.icon
            return (
              <button
                className={cn(
                  'flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-medium transition-colors',
                  state.selectedTab === tab.id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
                key={tab.id}
                onClick={() => setResourceTab(tab.id)}
                type="button"
              >
                <Icon className="size-3.5" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {state.selectedTab === 'overview' && (
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {state.metrics.map(metric => (
                <MetricCard key={metric.id} metric={metric} />
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-(--ui-stroke-tertiary) p-4">
                <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">CPU History (60s)</h4>
                <div className="flex items-end gap-px" style={{ height: 64 }}>
                  {state.metrics.find(m => m.id === 'cpu')?.history.map((v, i) => (
                    <div
                      className={cn(
                        'flex-1 rounded-t-sm transition-all',
                        v > 80 ? 'bg-red-500' : v > 60 ? 'bg-amber-500' : 'bg-emerald-500'
                      )}
                      key={i}
                      style={{ height: `${(v / 100) * 100}%` }}
                      title={`${v}%`}
                    />
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-(--ui-stroke-tertiary) p-4">
                <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Active Alerts</h4>
                {state.alertHistory.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">No active alerts</p>
                ) : (
                  <div className="space-y-1">
                    {state.alertHistory.slice(-5).reverse().map(alert => (
                      <div className="flex items-center gap-2 text-xs" key={alert.id}>
                        <AlertTriangle className={cn(
                          'size-3 shrink-0',
                          alert.severity === 'critical' ? 'text-red-500' : alert.severity === 'warning' ? 'text-amber-500' : 'text-sky-500'
                        )} />
                        <span className="text-foreground/80">{alert.message}</span>
                        <span className="ml-auto text-muted-foreground/60">{new Date(alert.timestamp).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {state.selectedTab === 'processes' && (
          <div className="flex-1 overflow-y-auto p-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-(--ui-stroke-tertiary) text-muted-foreground">
                  <th className="pb-2 font-medium">Name</th>
                  <th className="pb-2 font-medium">PID</th>
                  <th className="pb-2 font-medium">CPU %</th>
                  <th className="pb-2 font-medium">Memory</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {state.processes.map(p => (
                  <tr className="border-b border-(--ui-stroke-tertiary)/50" key={p.id}>
                    <td className="py-1.5 font-medium text-foreground">{p.name}</td>
                    <td className="py-1.5 text-muted-foreground">{p.pid}</td>
                    <td className="py-1.5">
                      <span className={cn(p.cpu > 50 ? 'text-red-500' : p.cpu > 20 ? 'text-amber-500' : 'text-foreground')}>
                        {p.cpu}%
                      </span>
                    </td>
                    <td className="py-1.5 text-muted-foreground">{p.memory} MB</td>
                    <td className="py-1.5">
                      <Badge className={cn(
                        p.status === 'running' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-muted text-muted-foreground'
                      )} variant="secondary">{p.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {state.selectedTab === 'disks' && (
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {state.disks.map(disk => (
              <div className="rounded-xl border border-(--ui-stroke-tertiary) p-4" key={disk.mount}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground">{disk.mount}</span>
                  <span className="text-xs text-muted-foreground">{disk.used} GB / {disk.total} GB</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-(--ui-bg-quinary)">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      disk.percent > 85 ? 'bg-red-500' : disk.percent > 70 ? 'bg-amber-500' : 'bg-emerald-500'
                    )}
                    style={{ width: `${disk.percent}%` }}
                  />
                </div>
                <div className="mt-1 text-right text-[0.55rem] text-muted-foreground">{disk.percent}% used</div>
              </div>
            ))}
          </div>
        )}

        {state.selectedTab === 'network' && state.network && (
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <NetworkStatCard label="Download" value={`${state.network.rx} MB/s`} icon={Network} />
              <NetworkStatCard label="Upload" value={`${state.network.tx} MB/s`} icon={Network} />
              <NetworkStatCard label="Connections" value={String(state.network.connections)} icon={Activity} />
            </div>
          </div>
        )}
      </div>
    </PageShell>
  )
}

function MetricCard({ metric }: { metric: { id: string; label: string; value: number; unit: string; max: number; thresholds: { warning: number; critical: number } } }) {
  const ratio = metric.value / metric.max
  return (
    <div className="rounded-xl border border-(--ui-stroke-tertiary) p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{metric.label}</span>
        <Codicon name={metric.id === 'cpu' ? 'cpu' : metric.id === 'memory' ? 'database' : metric.id === 'gpu' ? 'symbol-method' : 'file-directory'} size="0.875rem" />
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="text-2xl font-semibold tabular-nums">{metric.value}</span>
        <span className="text-xs text-muted-foreground">{metric.unit}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-(--ui-bg-quinary)">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            ratio > 0.8 ? 'bg-red-500' : ratio > 0.6 ? 'bg-amber-500' : 'bg-emerald-500'
          )}
          style={{ width: `${Math.min(ratio * 100, 100)}%` }}
        />
      </div>
    </div>
  )
}

function NetworkStatCard({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-(--ui-stroke-tertiary) p-4">
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-muted-foreground" />
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
      </div>
      <div className="mt-2 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  )
}
