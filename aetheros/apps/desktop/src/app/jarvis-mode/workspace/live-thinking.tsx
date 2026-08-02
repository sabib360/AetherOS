import { useStore } from '@nanostores/react'
import { memo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { $jarvisThinkingStage, $jarvisThinkingLabel, type ThinkingStage } from '@/store/jarvis-mode'

const STAGES: { stage: ThinkingStage; label: string; icon: string; color: string }[] = [
  { stage: 'understanding', label: 'Understanding', icon: 'search', color: '#00d4ff' },
  { stage: 'planning', label: 'Planning', icon: 'list-flat', color: '#0066ff' },
  { stage: 'searching', label: 'Searching', icon: 'database', color: '#a78bfa' },
  { stage: 'using-tools', label: 'Using Tools', icon: 'tools', color: '#f59e0b' },
  { stage: 'executing', label: 'Executing', icon: 'play', color: '#22c55e' },
  { stage: 'validating', label: 'Validating', icon: 'pass', color: '#00d4ff' },
  { stage: 'complete', label: 'Complete', icon: 'check', color: '#22c55e' },
]

function getStageIndex(current: ThinkingStage): number {
  return STAGES.findIndex(s => s.stage === current)
}

function LiveThinkingComponent() {
  const stage = useStore($jarvisThinkingStage)
  const label = useStore($jarvisThinkingLabel)
  const isActive = stage !== 'idle' && stage !== 'complete'
  const currentIdx = getStageIndex(stage)

  if (stage === 'idle') return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="flex flex-col items-center gap-3 py-4"
      >
        {/* Pulsing core indicator */}
        {isActive && (
          <div className="relative">
            <motion.div
              className="size-3 rounded-full bg-[#00d4ff]"
              animate={{
                scale: [1, 1.4, 1],
                opacity: [0.8, 0.4, 0.8],
                boxShadow: [
                  '0 0 12px #00d4ff60',
                  '0 0 24px #00d4ff40',
                  '0 0 12px #00d4ff60'
                ]
              }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
        )}

        {/* Stage pipeline */}
        <div className="flex items-center gap-1">
          {STAGES.map((s, i) => {
            const isPast = i < currentIdx
            const isCurrent = s.stage === stage
            const isFuture = i > currentIdx

            return (
              <div key={s.stage} className="flex items-center gap-1">
                <motion.div
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium transition-all ${
                    isCurrent
                      ? 'bg-white/[0.1] border border-white/[0.15]'
                      : isPast
                        ? 'opacity-50'
                        : 'opacity-20'
                  }`}
                  animate={isCurrent ? { scale: [1, 1.05, 1] } : undefined}
                  transition={isCurrent ? { duration: 1.5, repeat: Infinity } : undefined}
                >
                  <span style={{ color: isPast || isCurrent ? s.color : undefined }}>{s.label}</span>
                </motion.div>
                {i < STAGES.length - 1 && (
                  <div className={`w-3 h-px ${isPast ? 'bg-white/30' : 'bg-white/10'}`} />
                )}
              </div>
            )
          })}
        </div>

        {/* Current label */}
        {label && stage !== 'complete' && (
          <motion.div
            key={label}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[11px] text-white/40 font-mono"
          >
            {label}
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  )
}

export const LiveThinking = memo(LiveThinkingComponent)
