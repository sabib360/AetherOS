import { useStore } from '@nanostores/react'
import { memo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { $jarvisLeftPanelSection } from '@/store/jarvis-mode'
import { ProjectsView } from './projects-view'
import { MemoryView } from './memory-view'
import { KnowledgeView } from './knowledge-view'
import { FilesView } from './files-view'
import { SkillsView } from './skills-view'
import { McpView } from './mcp-view'
import { TerminalView } from './terminal-view'
import { BrowserView } from './browser-view'
import { CommunicationsView } from './communications-view'
import { SettingsView } from './settings-view'
import { AutomationDashboard } from '../automation/automation-dashboard'
import { AgentManagerPanel } from '../agents/agent-manager'

const VIEW_REGISTRY: Record<string, React.ComponentType> = {
  projects: ProjectsView,
  memory: MemoryView,
  knowledge: KnowledgeView,
  files: FilesView,
  skills: SkillsView,
  mcp: McpView,
  terminal: TerminalView,
  browser: BrowserView,
  communications: CommunicationsView,
  settings: SettingsView,
  automation: AutomationDashboard,
  agents: AgentManagerPanel,
}

function SectionContentComponent() {
  const section = useStore($jarvisLeftPanelSection)
  const Component = VIEW_REGISTRY[section]

  if (!Component) return null

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={section}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
        className="h-full"
      >
        <Component />
      </motion.div>
    </AnimatePresence>
  )
}

export const SectionContent = memo(SectionContentComponent)
