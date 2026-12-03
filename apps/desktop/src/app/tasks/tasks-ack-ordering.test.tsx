import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { pauseCronJob, triggerCronJob } from '@/aetheros'
import { $desktopActionTasks } from '@/store/activity'
import { $cronJobs, setCronJobs } from '@/store/cron'
import type { CronJob } from '@/types/aetheros'

import { TasksView } from './index'

vi.mock('@/aetheros', () => ({
  deleteCronJob: vi.fn(),
  pauseCronJob: vi.fn(),
  resumeCronJob: vi.fn(),
  triggerCronJob: vi.fn(),
}))

// CronJob only requires id + enabled; `title` is read by the row mapper
// (which types jobs as any), so it rides along for accessible labels.
const jobAlpha = { enabled: true, id: 'a', state: 'scheduled', title: 'Alpha' } as unknown as CronJob
const jobBeta = { enabled: true, id: 'b', state: 'scheduled', title: 'Beta' } as unknown as CronJob

function seedJobs() {
  setCronJobs([jobAlpha, jobBeta])
  $desktopActionTasks.set({})
}

function renderView() {
  return render(
    <MemoryRouter>
      <TasksView />
    </MemoryRouter>,
  )
}

const pauseAlpha = () => screen.getByLabelText('Pause Alpha') as HTMLButtonElement
const runBeta = () => screen.getByLabelText('Run Beta now') as HTMLButtonElement

describe('tasks acknowledgement ordering (pause/resume acks)', () => {
  beforeEach(() => {
    seedJobs()
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('a second row cannot re-enable a row with a request in flight', async () => {
    let resolvePause!: (job: CronJob) => void
    let resolveTrigger!: (job: CronJob) => void
    vi.mocked(pauseCronJob).mockReturnValue(new Promise<CronJob>(r => { resolvePause = r }))
    vi.mocked(triggerCronJob).mockReturnValue(new Promise<CronJob>(r => { resolveTrigger = r }))

    renderView()

    fireEvent.click(pauseAlpha())
    expect(pauseAlpha().disabled).toBe(true)

    // Beta's activity must not clear Alpha's busy lock: with a single shared
    // slot this re-enabled Alpha mid-flight, letting a stale ack win.
    fireEvent.click(runBeta())
    expect(pauseAlpha().disabled).toBe(true)
    expect(runBeta().disabled).toBe(true)

    // Resolve out of order; each authoritative ack applies to its own row.
    resolveTrigger({ ...jobBeta, state: 'scheduled' })
    resolvePause({ ...jobAlpha, state: 'paused' })

    // The applied pause flips the row's control to Resume; the row is live again.
    await waitFor(() => expect(screen.getByLabelText('Resume Alpha') as HTMLButtonElement).toBeDefined())
    expect((screen.getByLabelText('Resume Alpha') as HTMLButtonElement).disabled).toBe(false)
    expect(vi.mocked(pauseCronJob)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(pauseCronJob)).toHaveBeenCalledWith('a')
    expect($cronJobs.get().find(job => job.id === 'a')?.state).toBe('paused')
    expect($cronJobs.get().find(job => job.id === 'b')?.state).toBe('scheduled')
  })

  it('a rejected request leaves state untouched and re-enables the row', async () => {
    vi.mocked(pauseCronJob).mockRejectedValue(new Error('gateway offline'))

    renderView()

    fireEvent.click(pauseAlpha())
    expect(pauseAlpha().disabled).toBe(true)

    await waitFor(() => expect(pauseAlpha().disabled).toBe(false))
    expect($cronJobs.get().find(job => job.id === 'a')?.state).toBe('scheduled')
    expect(vi.mocked(pauseCronJob)).toHaveBeenCalledTimes(1)
  })

  it('a late acknowledgement cannot resurrect a removed row', async () => {
    let resolvePause!: (job: CronJob) => void
    vi.mocked(pauseCronJob).mockReturnValue(new Promise<CronJob>(r => { resolvePause = r }))

    renderView()

    fireEvent.click(pauseAlpha())

    // An external authoritative removal (controller poll, second surface)
    // drops the row while the pause ack is still in flight.
    const { updateCronJobs } = await import('@/store/cron')
    updateCronJobs(rows => rows.filter(row => row.id !== 'a'))
    await waitFor(() => expect(screen.queryByLabelText('Pause Alpha')).toBeNull())

    // The stale pause ack arrives after the removal: id-matched map is a no-op.
    resolvePause({ ...jobAlpha, state: 'paused' })
    // Flush the ack continuation deterministically, then assert absence.
    await act(async () => {})
    expect(vi.mocked(pauseCronJob)).toHaveBeenCalledTimes(1)
    expect($cronJobs.get().some(job => job.id === 'a')).toBe(false)
    expect(screen.queryByLabelText('Pause Alpha')).toBeNull()
    expect(screen.queryByLabelText('Resume Alpha')).toBeNull()
  })
})
