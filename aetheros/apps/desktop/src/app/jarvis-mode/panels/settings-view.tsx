import { useStore } from '@nanostores/react'
import { memo, useCallback } from 'react'
import { motion } from 'motion/react'
import { Codicon } from '@/components/ui/codicon'
import {
  $jarvisMode,
  $jarvisVoiceMode,
  toggleJarvisMode,
  setJarvisVoiceMode,
  type VoiceMode
} from '@/store/jarvis-mode'

function SettingsToggle({ label, description, enabled, onChange }: {
  label: string; description: string; enabled: boolean; onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
      <div>
        <div className="text-[13px] font-medium text-white/70">{label}</div>
        <div className="text-[11px] text-white/30 mt-0.5">{description}</div>
      </div>
      <button
        onClick={() => onChange(!enabled)}
        className={`relative w-10 h-5 rounded-full transition-all duration-300 ${enabled ? 'bg-[#00d4ff]' : 'bg-white/[0.1]'}`}
      >
        <motion.div
          className="absolute top-0.5 size-4 rounded-full bg-white shadow-sm"
          animate={{ x: enabled ? 20 : 2 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        />
      </button>
    </div>
  )
}

function VoiceModeSelector() {
  const voiceMode = useStore($jarvisVoiceMode)
  const options: { value: VoiceMode; label: string }[] = [
    { value: 'off', label: 'Off' },
    { value: 'push-to-talk', label: 'Push to Talk' },
    { value: 'continuous', label: 'Continuous' },
    { value: 'wake-word', label: 'Wake Word' },
  ]

  return (
    <div className="space-y-2">
      <div className="text-[12px] text-white/30">Voice Mode</div>
      <div className="flex gap-1">
        {options.map(opt => (
          <button
            key={opt.value}
            onClick={() => setJarvisVoiceMode(opt.value)}
            className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
              voiceMode === opt.value
                ? 'bg-[#00d4ff]/20 text-[#00d4ff] border border-[#00d4ff]/30'
                : 'bg-white/[0.04] text-white/30 border border-transparent hover:text-white/50'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function SettingsViewComponent() {
  const jarvisEnabled = useStore($jarvisMode)

  return (
    <div className="h-full flex flex-col p-6">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-white/90">Jarvis Mode Settings</h2>
        <p className="text-[12px] text-white/30 mt-0.5">Configure your AI operating system</p>
      </div>

      <div className="space-y-3 flex-1 overflow-y-auto scrollbar-dt">
        <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex items-center justify-center size-10 rounded-xl bg-gradient-to-br from-[#0066ff] to-[#00d4ff]">
              <Codicon name="hubot" className="size-5 text-white" />
            </div>
            <div>
              <div className="text-[14px] font-semibold text-white/90">Jarvis Mode</div>
              <div className="text-[11px] text-white/30">AI Operating System</div>
            </div>
            <div className="ml-auto">
              <button
                onClick={toggleJarvisMode}
                className={`relative w-12 h-6 rounded-full transition-all duration-300 ${jarvisEnabled ? 'bg-[#00d4ff]' : 'bg-white/[0.1]'}`}
              >
                <motion.div
                  className="absolute top-0.5 size-5 rounded-full bg-white shadow-md"
                  animate={{ x: jarvisEnabled ? 26 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              </button>
            </div>
          </div>

          <VoiceModeSelector />
        </div>

        <SettingsToggle label="Animations" description="Animated backgrounds and transitions" enabled onChange={() => {}} />
        <SettingsToggle label="GPU Effects" description="Hardware-accelerated visual effects" enabled onChange={() => {}} />
        <SettingsToggle label="Performance Mode" description="Reduce visual fidelity for speed" enabled={false} onChange={() => {}} />
        <SettingsToggle label="Developer Mode" description="Show advanced debugging info" enabled={false} onChange={() => {}} />
        <SettingsToggle label="Auto Model Selection" description="Let Jarvis choose the best model" enabled onChange={() => {}} />

        <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
          <div className="text-[13px] font-medium text-white/70 mb-3">System</div>
          <div className="space-y-2">
            <button className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-white/[0.04] text-left transition-colors">
              <span className="text-[12px] text-white/50">Clear All Memories</span>
              <Codicon name="trash" className="size-3.5 text-white/20" />
            </button>
            <button className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-white/[0.04] text-left transition-colors">
              <span className="text-[12px] text-white/50">Reset Jarvis Mode</span>
              <Codicon name="refresh" className="size-3.5 text-white/20" />
            </button>
            <button className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-white/[0.04] text-left transition-colors">
              <span className="text-[12px] text-red-400/60">Exit Jarvis Mode</span>
              <Codicon name="sign-out" className="size-3.5 text-red-400/60" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 text-[10px] text-white/15 text-center">
        AetherOS Jarvis Mode v1.0.0
      </div>
    </div>
  )
}

export const SettingsView = memo(SettingsViewComponent)
