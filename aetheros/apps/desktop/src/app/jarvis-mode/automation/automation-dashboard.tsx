import { useStore } from '@nanostores/react'
import { AnimatePresence, motion } from 'motion/react'
import { memo, useCallback, useState } from 'react'

import { Codicon } from '@/components/ui/codicon'
import {
  $jarvisAutomationJobs,
  addJarvisJob,
  addJarvisNotification,
  type JarvisAutomationJob,
  updateJarvisJob
} from '@/store/jarvis-mode'

type JobFilter = 'all' | 'running' | 'queued' | 'completed' | 'failed'

const FILTERS: { id: JobFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'running', label: 'Running' },
  { id: 'queued', label: 'Queued' },
  { id: 'completed', label: 'Completed' },
  { id: 'failed', label: 'Failed' },
]

const JOB_COLORS: Record<string, string> = {
  running: '#22c55e',
  queued: '#f59e0b',
  completed: '#00d4ff',
  failed: '#ef4444',
  paused: '#64748b',
}

function JobCard({ job }: { job: JarvisAutomationJob }) {
  const color = JOB_COLORS[job.status] ?? '#64748b'

  const handleRetry = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    updateJarvisJob(job.id, { status: 'queued' })
    addJarvisNotification({ title: 'Job Retried', message: `${job.name} has been requeued`, type: 'info' })
  }, [job.id, job.name])

  const handleCancel = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    updateJarvisJob(job.id, { status: 'failed' })
    addJarvisNotification({ title: 'Job Cancelled', message: `${job.name} was cancelled`, type: 'warning' })
  }, [job.id, job.name])

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.05] transition-all"
      exit={{ opacity: 0, scale: 0.95 }}
      initial={{ opacity: 0, y: 8 }}
      layout
    >
      <div className="flex items-start gap-3">
        <div className="flex items-center justify-center size-8 rounded-lg shrink-0" style={{ backgroundColor: `${color}15` }}>
          <Codicon
            className="size-4"
            name={job.type === 'scheduled' ? 'calendar' : job.type === 'background' ? 'server-process' : 'zap'}
            style={{ color }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium text-white/80 truncate">{job.name}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full capitalize" style={{ backgroundColor: `${color}15`, color }}>
              {job.status}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-1 text-[11px] text-white/30">
            <span className="capitalize">{job.type}</span>
            {job.eta && (
              <span>ETA: {new Date(job.eta).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            )}
            {job.startedAt && (
              <span>Started {new Date(job.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            )}
          </div>
          {job.progress !== undefined && job.status === 'running' && (
            <div className="mt-2 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <motion.div
                animate={{ width: `${job.progress}%` }}
                className="h-full rounded-full"
                initial={{ width: 0 }}
                style={{ background: `linear-gradient(90deg, ${color}, ${color}88)` }}
                transition={{ duration: 0.5 }}
              />
            </div>
          )}
          {job.error && job.status === 'failed' && (
            <div className="mt-1.5 text-[11px] text-red-400/60 truncate">{job.error}</div>
          )}
          <div className="flex items-center gap-2 mt-2">
            {job.status === 'failed' && (
              <button className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] bg-white/[0.05] text-white/40 hover:text-white/70 transition-colors" onClick={handleRetry}>
                <Codicon className="size-3" name="refresh" />
                Retry
              </button>
            )}
            {job.status === 'running' && (
              <button className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] bg-white/[0.05] text-white/40 hover:text-red-400 transition-colors" onClick={handleCancel}>
                <Codicon className="size-3" name="close" />
                Cancel
              </button>
            )}
            {job.status === 'completed' && (
              <button className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] bg-white/[0.05] text-white/40 hover:text-white/70 transition-colors">
                <Codicon className="size-3" name="output" />
                Logs
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

function AutomationDashboardComponent() {
  const [filter, setFilter] = useState<JobFilter>('all')
  const jobs = useStore($jarvisAutomationJobs)

  const filtered = jobs.filter(j => filter === 'all' || j.status === filter)

  const counts = {
    all: jobs.length,
    running: jobs.filter(j => j.status === 'running').length,
    queued: jobs.filter(j => j.status === 'queued').length,
    completed: jobs.filter(j => j.status === 'completed').length,
    failed: jobs.filter(j => j.status === 'failed').length,
  }

  const handleCreateAutomation = useCallback(() => {
    const job: JarvisAutomationJob = {
      id: `auto-${Date.now()}`,
      name: `Automation ${jobs.length + 1}`,
      status: 'queued',
      type: 'triggered',
    }

    addJarvisJob(job)
    addJarvisNotification({ title: 'Automation Created', message: `${job.name} has been queued`, type: 'success' })
  }, [jobs.length])

  return (
    <div className="h-full flex flex-col p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-white/90">Automation</h2>
          <p className="text-[12px] text-white/30 mt-0.5">Background jobs & workflows</p>
        </div>
        <button
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[#0066ff]/20 text-[#00d4ff] border border-[#0066ff]/30 hover:bg-[#0066ff]/30 transition-all"
          onClick={handleCreateAutomation}
        >
          <Codicon className="size-3.5" name="zap" />
          New Automation
        </button>
      </div>

      <div className="flex gap-1 mb-4">
        {FILTERS.map(f => (
          <button
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
              filter === f.id
                ? 'bg-white/[0.08] text-white/80 border border-white/[0.1]'
                : 'text-white/30 hover:text-white/50 border border-transparent'
            }`}
            key={f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
            <span className="text-[10px] text-white/20">({counts[f.id]})</span>
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-dt space-y-2">
        <AnimatePresence mode="popLayout">
          {filtered.length === 0 ? (
            <motion.div
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-16 text-center"
              initial={{ opacity: 0 }}
            >
              <Codicon className="size-12 text-white/[0.06] mb-3" name="run-all" />
              <span className="text-[13px] text-white/20">No {filter === 'all' ? '' : filter} jobs</span>
              <span className="text-[11px] text-white/15 mt-1">Create an automation to get started</span>
            </motion.div>
          ) : (
            filtered.map(job => (
              <JobCard job={job} key={job.id} />
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export const AutomationDashboard = memo(AutomationDashboardComponent)
