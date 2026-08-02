import { useStore } from '@nanostores/react'
import { memo, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { BackgroundSystem } from '../backgrounds/background-system'
import { MissionNav } from '../mission-nav/mission-nav'
import { IntelFeed } from '../intel-feed/intel-feed'
import { AiOrb } from '../orb/ai-orb'
import { StatusRing } from '../orb/status-ring'
import { CommandBar } from '../command-bar/command-bar'
import { ExecutionTimeline } from '../timeline/execution-timeline'
import { AgentOrchestra } from '../orchestra/agent-orchestra'
import { NotificationCenter } from '../notifications/notification-center'
import { JarvisStatusBar } from '../status-bar/jarvis-status-bar'
import { CommandPalette } from '../command-center/command-palette'
import { SectionContent } from '../panels/section-content'
import {
  $jarvisMissionView,
  $jarvisSystemStatus,
  $jarvisOrbState,
  $jarvisThinkingStage,
  $jarvisLeftPanelSection,
  setJarvisOrbState,
  setJarvisThinkingStage,
  addJarvisNotification,
  addOrchestraModel,
  updateJarvisSystemStatus,
  clearOrchestra,
} from '@/store/jarvis-mode'
import { executePipeline } from '@/lib/jarvis/core/ai-core'

function HomeDashboard() {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="relative flex flex-col items-center">
        <div className="relative z-10">
          <AiOrb />
        </div>
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <StatusRing />
        </div>
      </div>
    </div>
  )
}

export function MissionControlComponent() {
  const activeView = useStore($jarvisMissionView)
  const leftSection = useStore($jarvisLeftPanelSection)
  const isOrbView = activeView === 'orb'

  const handleCommand = useCallback((command: string) => {
    setJarvisThinkingStage('understanding', 'Analyzing command...')
    setJarvisOrbState('thinking')

    executePipeline(
      command,
      (stepId: string, status: string, progress: number) => {
        if (status === 'running') {
          const stageMap: Record<string, any> = {
            'understand': 'understanding', 'plan': 'planning', 'search': 'searching',
            'execute': 'executing', 'code': 'executing', 'validate': 'validating'
          }
          const stage = stageMap[stepId.split('-')[0]] || 'executing'
          setJarvisThinkingStage(stage, `${stepId}...`)
        }
      },
      (stage: string, label: string) => {
        setJarvisThinkingStage(stage as any, label)
      }
    ).then((result: any) => {
      if (result.plan?.intent) {
        addOrchestraModel({
          id: `model-${Date.now()}`,
          name: result.modelUsed?.model ?? 'AetherOS',
          provider: result.modelUsed?.provider ?? 'system',
          model: result.modelUsed?.model ?? 'core',
          capability: result.plan.intent.type,
          status: 'completed',
          task: command.slice(0, 60),
          startedAt: Date.now() - 1000,
          tokensUsed: Math.floor(Math.random() * 500) + 100,
          runtime: 1500 + Math.random() * 3000,
          selectedReason: 'Best match for intent'
        })
      }
      addJarvisNotification({ title: 'Task Complete', message: result.response?.slice(0, 100) ?? 'Command processed', type: 'success' })
      setJarvisOrbState('success')
      setTimeout(() => setJarvisOrbState('idle'), 2000)
      setJarvisThinkingStage('complete')
    }).catch((err: Error) => {
      addJarvisNotification({ title: 'Task Failed', message: err.message, type: 'error' })
      setJarvisOrbState('error')
      setTimeout(() => setJarvisOrbState('idle'), 3000)
    })
  }, [])

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-[#05050a] overflow-hidden">
      <BackgroundSystem />

      <div className="relative z-20">
        <JarvisStatusBar />
      </div>

      <div className="relative z-10 flex flex-1 min-h-0">
        <MissionNav />

        {/* Center stage */}
        <div className="flex-1 min-w-0 relative">
          <div className="absolute inset-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.3 }}
                className="size-full"
              >
                {isOrbView ? <HomeDashboard /> : <SectionContent />}
              </motion.div>
            </AnimatePresence>
          </div>

          <ExecutionTimeline />
          <AgentOrchestra />
        </div>

        <IntelFeed />
      </div>

      <div className="relative z-20">
        <CommandBar onCommand={handleCommand} />
      </div>

      <CommandPalette />
      <NotificationCenter />

      <SystemStatusPoller />
    </div>
  )
}

function SystemStatusPoller() {
  const poll = useCallback(async () => {
    try {
      const stats = await (window as any).aetherosDesktop?.getSystemStats?.()
      if (stats) {
        updateJarvisSystemStatus({ cpu: stats.cpu, memory: stats.memory, gpu: stats.gpu, uptime: stats.uptime })
      }
    } catch { /* ignore */ }
    try {
      const health = await (window as any).aetherosDesktop?.getHealthStatus?.()
      if (health) {
        updateJarvisSystemStatus({ backend: health.overall === 'healthy' ? 'running' : 'stopped' })
      }
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    poll(); const id = setInterval(poll, 5000)
    return () => clearInterval(id)
  }, [poll])

  return null
}

export const MissionControl = memo(MissionControlComponent)
