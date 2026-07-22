import { updateSystemStats, updateHealthStatus, type SystemStats, type HealthStatus } from '@/store/system'

let pollInterval: ReturnType<typeof setInterval> | null = null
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
