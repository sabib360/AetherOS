import { useStore } from '@nanostores/react'
import { memo, useEffect, useState } from 'react'

import { Codicon } from '@/components/ui/codicon'
import {
  $jarvisActiveAgentCount,
  $jarvisRunningJobCount,
  $jarvisSystemStatus,
  $jarvisThinkingStage,
  $jarvisUnreadCount,
  type ThinkingStage
} from '@/store/jarvis-mode'

function StatusDot({ color }: { color: string }) {
  return (
    <span
      className="inline-block size-1.5 rounded-full"
      style={{
        backgroundColor: color,
        boxShadow: `0 0 6px ${color}`
      }}
    />
  )
}

const STAGE_LABELS: Record<ThinkingStage, string> = {
  idle: 'Idle',
  understanding: 'Understanding',
  planning: 'Planning',
  searching: 'Searching',
  'using-tools': 'Using Tools',
  executing: 'Executing',
  validating: 'Validating',
  complete: 'Complete'
}

function StatusBarIndicator({
  icon,
  label,
  value,
  color,
  glow
}: {
  icon: string
  label: string
  value: string | number
  color: string
  glow?: boolean
}) {
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.03] border border-white/[0.06]">
      <Codicon className="size-3.5" name={icon} style={{ color }} />
      <span className="text-[10px] text-white/40 uppercase tracking-wider">{label}</span>
      <span className="text-[11px] font-medium text-white/80" style={glow ? { color, textShadow: `0 0 8px ${color}40` } : undefined}>
        {value}
      </span>
    </div>
  )
}

function JarvisStatusBarComponent() {
  const status = useStore($jarvisSystemStatus)
  const agentCount = useStore($jarvisActiveAgentCount)
  const jobCount = useStore($jarvisRunningJobCount)
  const unreadCount = useStore($jarvisUnreadCount)
  const thinkingStage = useStore($jarvisThinkingStage)
  const [time, setTime] = useState(new Date())

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000)

    return () => clearInterval(interval)
  }, [])

  const gatewayColor = status.gateway === 'connected' ? '#22c55e' : status.gateway === 'connecting' ? '#f59e0b' : '#ef4444'
  const backendColor = status.backend === 'running' ? '#22c55e' : status.backend === 'starting' ? '#f59e0b' : '#ef4444'
  const thinkingColor = thinkingStage === 'idle' ? '#64748b' : thinkingStage === 'complete' ? '#22c55e' : '#00d4ff'

  return (
    <div className="flex items-center justify-between px-4 py-1.5 border-b border-white/[0.06] bg-black/30 backdrop-blur-xl">
      {/* Left: AI Status */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.03] border border-white/[0.06]">
          <StatusDot color={thinkingColor} />
          <span className="text-[10px] text-white/40 uppercase tracking-wider">AI</span>
          <span className="text-[11px] font-medium text-white/80">{STAGE_LABELS[thinkingStage]}</span>
        </div>

        {status.model && (
          <StatusBarIndicator color="#00d4ff" icon="symbol-method" label="Model" value={status.model} />
        )}
      </div>

      {/* Center: System */}
      <div className="flex items-center gap-1.5">
        <StatusBarIndicator color={status.cpu > 80 ? '#ef4444' : '#22c55e'} icon="dashboard" label="CPU" value={`${Math.round(status.cpu)}%`} />
        <StatusBarIndicator color={status.memory.percent > 80 ? '#ef4444' : '#22c55e'} icon="database" label="RAM" value={`${Math.round(status.memory.percent)}%`} />

        {status.gpu && (
          <StatusBarIndicator color="#a78bfa" icon="gpu" label="GPU" value={`${Math.round(status.gpu.percent)}%`} />
        )}

        <div className="w-px h-3 bg-white/10 mx-1" />

        <StatusBarIndicator color={gatewayColor} glow={status.gateway === 'connected'} icon="server" label="Gateway" value={status.gateway} />
        <StatusBarIndicator color={backendColor} glow={status.backend === 'running'} icon="server-process" label="Backend" value={status.backend} />
      </div>

      {/* Right: Tasks, Notifications, Time */}
      <div className="flex items-center gap-1.5">
        {agentCount > 0 && (
          <StatusBarIndicator color="#00d4ff" glow icon="robot" label="Agents" value={agentCount} />
        )}
        {jobCount > 0 && (
          <StatusBarIndicator color="#f59e0b" glow icon="run-all" label="Jobs" value={jobCount} />
        )}
        {unreadCount > 0 && (
          <StatusBarIndicator color="#ef4444" glow icon="bell" label="" value={unreadCount} />
        )}

        <div className="w-px h-3 bg-white/10 mx-1" />

        <span className="text-[11px] font-mono text-white/30">
          {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
  )
}

export const JarvisStatusBar = memo(JarvisStatusBarComponent)
