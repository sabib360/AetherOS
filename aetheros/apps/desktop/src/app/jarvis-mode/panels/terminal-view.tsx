import { memo, useState } from 'react'
import { motion } from 'motion/react'
import { Codicon } from '@/components/ui/codicon'

function TerminalViewComponent() {
  const [command, setCommand] = useState('')
  const [history, setHistory] = useState<{ cmd: string; output: string }[]>([
    { cmd: 'echo $SHELL', output: '/bin/zsh' },
    { cmd: 'whoami', output: 'aetheros' },
  ])

  const handleSubmit = () => {
    if (!command.trim()) return
    setHistory(prev => [...prev, { cmd: command, output: `[Running in workspace...]\n$ ${command}` }])
    setCommand('')
  }

  return (
    <div className="h-full flex flex-col p-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-white/90">Terminal</h2>
        <p className="text-[12px] text-white/30 mt-0.5">Command line interface</p>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-dt mb-3 font-mono">
        {history.map((entry, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mb-2"
          >
            <div className="flex items-center gap-2 text-[12px]">
              <span className="text-emerald-400">$</span>
              <span className="text-white/70">{entry.cmd}</span>
            </div>
            <div className="text-[11px] text-white/40 whitespace-pre-wrap pl-4 mt-0.5">
              {entry.output}
            </div>
          </motion.div>
        ))}
      </div>

      <div className="flex items-center gap-2 p-2 rounded-xl bg-black/40 border border-white/[0.06]">
        <span className="text-emerald-400 text-[13px] font-mono">$</span>
        <input
          value={command}
          onChange={e => setCommand(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSubmit()}
          placeholder="Enter command..."
          className="flex-1 bg-transparent text-[13px] font-mono text-white/80 placeholder:text-white/20 outline-none"
        />
      </div>
    </div>
  )
}

export const TerminalView = memo(TerminalViewComponent)
