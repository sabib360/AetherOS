import { useStore } from '@nanostores/react'
import { AnimatePresence, motion } from 'motion/react'
import { memo, useCallback, useEffect, useRef, useState } from 'react'

import { Codicon } from '@/components/ui/codicon'
import {
  $jarvisVoiceListening,
  $jarvisVoiceMode,
  $jarvisVoiceTranscript,
  setJarvisVoiceMode
} from '@/store/jarvis-mode'

function WaveformBar({ active, index }: { active: boolean; index: number }) {
  const height = active ? 12 + Math.sin(Date.now() / 200 + index) * 10 : 3

  return (
    <motion.div
      animate={{
        height: active ? [8 + Math.random() * 16, 4 + Math.random() * 20, 8 + Math.random() * 16] : 3,
        opacity: active ? [0.8, 0.4, 0.8] : 0.2,
      }}
      className="w-0.5 rounded-full bg-[#00d4ff]"
      transition={{
        duration: 0.6 + Math.random() * 0.4,
        repeat: Infinity,
        ease: 'easeInOut',
        delay: index * 0.08,
      }}
    />
  )
}

function VoiceVisualizer() {
  return (
    <div className="flex items-center justify-center gap-0.5 h-8 px-4">
      {Array.from({ length: 24 }, (_, i) => (
        <WaveformBar active index={i} key={i} />
      ))}
    </div>
  )
}

interface VoiceControlsProps {
  onTranscript?: (text: string) => void
}

function VoiceControlsComponent({ onTranscript }: VoiceControlsProps) {
  const voiceMode = useStore($jarvisVoiceMode)
  const voiceListening = useStore($jarvisVoiceListening)
  const voiceTranscript = useStore($jarvisVoiceTranscript)
  const [pushToTalkHeld, setPushToTalkHeld] = useState(false)
  const recognitionRef = useRef<any>(null)
  const wakeWordRef = useRef('aetheros')

  const startListening = useCallback(() => {
    $jarvisVoiceListening.set(true)

    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

      if (SpeechRecognition) {
        const recognition = new SpeechRecognition()
        recognition.continuous = voiceMode === 'continuous' || voiceMode === 'wake-word'
        recognition.interimResults = true
        recognition.lang = 'en-US'

        recognition.onresult = (event: any) => {
          let finalTranscript = ''
          let interimTranscript = ''

          for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript
            } else {
              interimTranscript += event.results[i][0].transcript
            }
          }

          const transcript = finalTranscript || interimTranscript

          if (transcript) {
            $jarvisVoiceTranscript.set(transcript)

            if (voiceMode === 'wake-word' && finalTranscript.toLowerCase().includes(wakeWordRef.current)) {
              onTranscript?.(finalTranscript)
            } else if (voiceMode !== 'wake-word' && finalTranscript) {
              onTranscript?.(finalTranscript)
            }
          }
        }

        recognition.onend = () => {
          if (voiceMode === 'continuous' || voiceMode === 'wake-word') {
            try { recognition.start() } catch { /* already stopped */ }
          } else {
            $jarvisVoiceListening.set(false)
          }
        }

        recognition.start()
        recognitionRef.current = recognition
      }
    } catch { /* no speech API */ }
  }, [voiceMode, onTranscript])

  const stopListening = useCallback(() => {
    $jarvisVoiceListening.set(false)

    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch { /* ignore */ }
      recognitionRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => { stopListening() }
  }, [stopListening])

  const handleVoiceToggle = useCallback(() => {
    if (voiceMode === 'off') {
      setJarvisVoiceMode('push-to-talk')
    } else {
      setJarvisVoiceMode('off')
      stopListening()
    }
  }, [voiceMode, stopListening])

  const handleMouseDown = useCallback(() => {
    if (voiceMode === 'push-to-talk') {
      setPushToTalkHeld(true)
      startListening()
    }
  }, [voiceMode, startListening])

  const handleMouseUp = useCallback(() => {
    if (voiceMode === 'push-to-talk') {
      setPushToTalkHeld(false)
      stopListening()
    }
  }, [voiceMode, stopListening])

  return (
    <div className="relative">
      <AnimatePresence>
        {voiceListening && (
          <motion.div
            animate={{ opacity: 1, scale: 1 }}
            className="absolute -top-24 left-1/2 -translate-x-1/2 bg-black/80 backdrop-blur-xl border border-[#00d4ff]/30 rounded-2xl p-4 shadow-lg shadow-[#00d4ff]/10"
            exit={{ opacity: 0, scale: 0.9 }}
            initial={{ opacity: 0, scale: 0.9 }}
          >
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2">
                <motion.div
                  animate={{ scale: [1, 1.3, 1], opacity: [0.8, 0.3, 0.8] }}
                  className="size-2 rounded-full bg-[#00d4ff]"
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
                <span className="text-[11px] text-white/50 font-medium">Listening...</span>
              </div>
              <VoiceVisualizer />
              {voiceTranscript && (
                <div className="text-[12px] text-white/60 max-w-[200px] text-center truncate">
                  "{voiceTranscript}"
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        className={`flex items-center justify-center size-9 rounded-xl transition-all shrink-0 ${
          voiceListening || pushToTalkHeld
            ? 'bg-[#00d4ff]/30 text-[#00d4ff] border border-[#00d4ff]/50 shadow-[0_0_12px_#00d4ff40]'
            : voiceMode !== 'off'
            ? 'bg-[#00d4ff]/15 text-[#00d4ff] border border-[#00d4ff]/20'
            : 'bg-white/[0.05] text-white/30 hover:text-white/60 border border-transparent'
        }`}
        onClick={handleVoiceToggle}
        onMouseDown={handleMouseDown}
        onMouseLeave={handleMouseUp}
        onMouseUp={handleMouseUp}
        title={voiceMode === 'off' ? 'Enable voice' : voiceMode === 'push-to-talk' ? 'Push to talk' : 'Voice mode'}
      >
        <Codicon
          className={`size-4 ${voiceListening ? 'animate-pulse' : ''}`}
          name={voiceListening || pushToTalkHeld ? 'mic' : voiceMode !== 'off' ? 'mic' : 'mic-outline'}
        />
      </button>
    </div>
  )
}

export const VoiceControls = memo(VoiceControlsComponent)
