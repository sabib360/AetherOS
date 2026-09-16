import { atom } from 'nanostores'

export type NavSectionId =
  | 'home'
  | 'chat'
  | 'jarvis-mode'
  | 'communications'
  | 'projects'
  | 'agents'
  | 'agent-hub'
  | 'models'
  | 'memory'
  | 'knowledge'
  | 'files'
  | 'browser'
  | 'automation'
  | 'extensions'
  | 'marketplace'
  | 'mcp'
  | 'security'
  | 'services'
  | 'tasks'
  | 'history'
  | 'logs'
  | 'settings'
  | 'help'
  | 'updates'
  | 'task-orchestrator'
  | 'resource-manager'
  | 'diagnostics'
  | 'service-manager'
  | 'sandbox'
  | 'workspace-manager'

export interface NavSection {
  id: NavSectionId
  label: string
  icon: string
  route: string
  badge?: number
  children?: NavSection[]
}

export const NAV_SECTIONS: NavSection[] = [
  // Routes must resolve in APP_ROUTES (src/app/routes.ts). '/' is the chat
  // root (new session); anything else unregistered is swallowed by
  // routeSessionId() and opens a bogus session — never point nav there.
  { id: 'home', label: 'Home', icon: 'home', route: '/home' },
  { id: 'jarvis-mode', label: 'Jarvis Mode', icon: 'hubot', route: '/jarvis' },
  { id: 'chat', label: 'Chat', icon: 'comment-discussion', route: '/' },
  { id: 'communications', label: 'Communications', icon: 'comment-discussion', route: '/messaging' },
  { id: 'projects', label: 'Projects', icon: 'project', route: '/projects' },
  { id: 'agents', label: 'Agents', icon: 'robot', route: '/agents' },
  { id: 'agent-hub', label: 'Agent Hub', icon: 'hubot', route: '/agent-hub' },
  { id: 'models', label: 'Models', icon: 'symbol-method', route: '/models' },
  { id: 'memory', label: 'Memory', icon: 'database', route: '/memory' },
  { id: 'knowledge', label: 'Knowledge', icon: 'book', route: '/knowledge' },
  { id: 'files', label: 'Files', icon: 'file-directory', route: '/files' },
  { id: 'browser', label: 'Browser', icon: 'globe', route: '/browser' },
  { id: 'automation', label: 'Automation', icon: 'run-all', route: '/automation' },
  {
    id: 'extensions',
    label: 'Extensions',
    icon: 'extensions',
    route: '/extensions',
    children: [
      { id: 'marketplace', label: 'Marketplace', icon: 'package', route: '/marketplace' },
      { id: 'mcp', label: 'MCP Servers', icon: 'server', route: '/mcp-manager' }
    ]
  },
  { id: 'security', label: 'Security Center', icon: 'shield', route: '/security' },
  { id: 'services', label: 'Services', icon: 'dashboard', route: '/services' },
  { id: 'tasks', label: 'Tasks', icon: 'checklist', route: '/tasks' },
  { id: 'task-orchestrator', label: 'Orchestrator', icon: 'graph', route: '/task-orchestrator' },
  { id: 'history', label: 'History', icon: 'history', route: '/history' },
  { id: 'logs', label: 'Logs', icon: 'output', route: '/logs' },
  { id: 'settings', label: 'Settings', icon: 'gear', route: '/settings' },
  { id: 'help', label: 'Help', icon: 'question', route: '/help' },
  { id: 'updates', label: 'Updates', icon: 'refresh', route: '/updates' },
  { id: 'resource-manager', label: 'Resource Manager', icon: 'dashboard', route: '/resource-manager' },
  { id: 'diagnostics', label: 'Diagnostics', icon: 'check', route: '/diagnostics' },
  { id: 'service-manager', label: 'Services Manager', icon: 'server', route: '/service-manager' },
  { id: 'sandbox', label: 'Sandbox', icon: 'lock', route: '/sandbox' },
  { id: 'workspace-manager', label: 'Workspaces', icon: 'project', route: '/workspace-manager' }
]

export const $activeNavSection = atom<NavSectionId>('home')
export const $sidebarCollapsed = atom(false)
export const $sidebarOpen = atom(true)
export const $sidebarWidth = atom(240)

export function setActiveNavSection(id: NavSectionId) {
  $activeNavSection.set(id)
}

export function toggleSidebarCollapsed() {
  $sidebarCollapsed.set(!$sidebarCollapsed.get())
}

export function setSidebarOpen(open: boolean) {
  $sidebarOpen.set(open)
}
