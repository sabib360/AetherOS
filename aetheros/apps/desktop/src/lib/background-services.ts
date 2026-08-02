import { updateSystemStats, updateHealthStatus, type SystemStats, type HealthStatus } from '@/store/system'
import { syncEngineState, updateEngineStats, updateJarvisSystemStatus, setAutonomyState } from '@/store/jarvis-mode'

let pollInterval: ReturnType<typeof setInterval> | null = null
let jarvisInitAttempted = false
const POLL_MS = 5000

export function startBackgroundServices() {
  if (pollInterval) return
  pollInterval = setInterval(pollSystemStats, POLL_MS)
  pollSystemStats()
}

export function stopBackgroundServices() {
  if (pollInterval) {
    clearInterval(pollInterval)
    pollInterval = null
  }
}

async function pollJarvisBackend() {
  try {
    const res = await fetch('http://127.0.0.1:9789/api/jarvis/health')
    if (res.ok) {
      const data = await res.json()
      syncEngineState({
        phase: data.engine_phase || 'idle',
        cycleCount: 0,
        isRunning: data.engine_running || false,
      })
      updateJarvisSystemStatus({
        backend: 'running',
        cpu: 0,
        memory: { used: 0, total: 0, percent: 0 },
        gpu: null,
      })
    }
  } catch {
    if (!jarvisInitAttempted) {
      jarvisInitAttempted = true
      import('./jarvis/core/startup').then(m => m.initializeJarvisEngine()).catch(() => {})
    }
  }
}

async function pollSystemStats() {
  try {
    if (window.aetherosDesktop?.getSystemStats) {
      const stats: SystemStats = await window.aetherosDesktop.getSystemStats()
      updateSystemStats(stats)
    }
  } catch {
    // Non-fatal
  }

  try {
    if (window.aetherosDesktop?.getHealthStatus) {
      const health = await window.aetherosDesktop.getHealthStatus() as HealthStatus
      updateHealthStatus(health)
    }
  } catch {
    // Non-fatal
  }

  await pollJarvisBackend()
}

export async function restartPythonRuntime(): Promise<boolean> {
  try {
    if (window.aetherosDesktop?.restartBackend) {
      await window.aetherosDesktop.restartBackend()
      return true
    }
  } catch {
    // Non-fatal
  }
  return false
}

export async function getServiceLogs(serviceId: string): Promise<string[]> {
  try {
    if (window.aetherosDesktop?.getServiceLogs) {
      return await window.aetherosDesktop.getServiceLogs(serviceId)
    }
  } catch {
    // Non-fatal
  }
  return []
}
