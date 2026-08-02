import { useStore } from '@nanostores/react'
import { memo, useState } from 'react'
import { motion } from 'motion/react'
import { Codicon } from '@/components/ui/codicon'
import { addJarvisNotification } from '@/store/jarvis-mode'

const MOCK_MEMORIES = [
  { type: 'preference' as const, label: 'Preferred dark theme', content: 'User prefers dark color schemes with blue accents', time: '2h ago' },
  { type: 'project' as const, label: 'AetherOS project context', content: 'Workspaces at /aetheros/apps/desktop', time: '1d ago' },
  { type: 'codebase' as const, label: 'Jarvis Mode architecture', content: 'Modular panel-based design using nanostores + motion', time: '3d ago' },
  { type: 'conversation' as const, label: 'Feature planning discussion', content: 'Discussed multi-agent orchestration patterns', time: '1w ago' },
]

const TYPE_CONFIG = {
  preference: { icon: 'settings-gear', color: '#a78bfa' },
  project: { icon: 'project', color: '#00d4ff' },
  codebase: { icon: 'code', color: '#22c55e' },
  conversation: { icon: 'comment-discussion', color: '#f59e0b' },
}

function MemoryViewComponent() {
  const [searchQuery, setSearchQuery] = useState('')

  return (
    <div className="h-full flex flex-col p-6">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-white/90">Memory</h2>
        <p className="text-[12px] text-white/30 mt-0.5">Persistent knowledge graph</p>
      </div>

      <div className="relative mb-4">
        <Codicon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-white/20" />
        <input
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search memories..."
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06] text-[13px] text-white/70 placeholder:text-white/20 outline-none focus:border-[#00d4ff]/40 transition-colors"
        />
      </div>

      <div className="flex items-center gap-2 mb-3">
        <span className="text-[10px] text-white/25 uppercase tracking-wider">Recent Memories</span>
        <div className="flex-1 h-px bg-white/[0.06]" />
        <span className="text-[10px] text-white/20">{MOCK_MEMORIES.length} items</span>
      </div>

      <div className="space-y-2 flex-1 overflow-y-auto scrollbar-dt">
        {MOCK_MEMORIES.map((mem, i) => {
          const cfg = TYPE_CONFIG[mem.type]
          return (
            <motion.div
              key={mem.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.05] transition-all cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <div className="flex items-center justify-center size-8 rounded-lg bg-white/[0.05] shrink-0" style={{ color: cfg.color }}>
                  <Codicon name={cfg.icon} className="size-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-white/70 truncate">{mem.label}</span>
                    <span className="text-[10px] text-white/20 ml-auto shrink-0">{mem.time}</span>
                  </div>
                  <div className="text-[11px] text-white/30 mt-0.5 line-clamp-2">{mem.content}</div>
                </div>
              </div>
            </motion.div>
          )
        })}
      </div>

      <div className="mt-4 p-3 rounded-xl bg-white/[0.02] border border-dashed border-white/[0.06]">
        <div className="flex items-center gap-2 text-[12px] text-white/25">
          <Codicon name="hubot" className="size-4 text-[#00d4ff]" />
          Memories are automatically stored and indexed for semantic recall
        </div>
      </div>
    </div>
  )
}

export const MemoryView = memo(MemoryViewComponent)
