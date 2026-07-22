const MAX_RECOVERY_ATTEMPTS = 3
const RECOVERY_WINDOW_MS = 60000
const STORAGE_KEY = 'hermes.desktop.crashRecovery'

interface CrashRecord {
  attempts: number
  lastCrash: number
  lastSessionId?: string
}

function loadRecord(): CrashRecord {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    // Non-fatal
  }
  return { attempts: 0, lastCrash: 0 }
}

function saveRecord(record: CrashRecord) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record))
  } catch {
    // Non-fatal
  }
}

export function recordCrash(sessionId?: string) {
  const record = loadRecord()
  const now = Date.now()

  if (now - record.lastCrash > RECOVERY_WINDOW_MS) {
    record.attempts = 0
  }

  record.attempts += 1
  record.lastCrash = now
  if (sessionId) record.lastSessionId = sessionId

  saveRecord(record)
}

export function shouldAttemptRecovery(): boolean {
  const record = loadRecord()
  const now = Date.now()
  if (now - record.lastCrash > RECOVERY_WINDOW_MS) return true
  return record.attempts < MAX_RECOVERY_ATTEMPTS
}

export function getCrashInfo(): { canRecover: boolean; lastSessionId?: string } {
  const record = loadRecord()
  return {
    canRecover: shouldAttemptRecovery(),
    lastSessionId: record.lastSessionId
  }
}

export function clearCrashRecord() {
  saveRecord({ attempts: 0, lastCrash: 0 })
}

export function reloadApp() {
  window.location.reload()
}

export function hardReset() {
  clearCrashRecord()
  if (window.aetherosDesktop?.restartBackend) {
    window.aetherosDesktop.restartBackend().then(() => window.location.reload())
  } else {
    window.location.reload()
  }
}
