import { useStore } from '@nanostores/react'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import {
  $agentHub,
  createAgent,
  deleteAgent,
  duplicateAgent,
  selectAgent,
  setAgentStatus,
  setEditingAgent,
  setFilterStatus,
  setFilterTemplate,
  setSearchQuery,
  type AgentTemplate,
  TEMPLATE_LABELS,
  TEMPLATE_DEFAULTS
} from '@/store/agent-hub'

const STATUS_GLYPH: Record<string, { color: string; label: string }> = {
  running: { color: 'bg-green-500', label: 'Running' },
  stopped: { color: 'bg-gray-400', label: 'Stopped' },
  paused: { color: 'bg-yellow-500', label: 'Paused' },
  error: { color: 'bg-red-500', label: 'Error' },
  created: { color: 'bg-blue-400', label: 'Created' }
}

const TEMPLATES = Object.entries(TEMPLATE_LABELS) as [AgentTemplate, string][]

const TEMPLATE_ICONS: Record<string, string> = {
  coding: '</>',
  research: '🔍',
  writing: '✎',
  automation: '⚡',
  'data-analyst': '📊',
  devops: '🔧',
  browser: '🌐',
  'file-manager': '📁',
  support: '💬',
  assistant: '👤',
  'social-media': '📱',
  email: '📧',
  knowledge: '📚',
  voice: '🎤',
  vision: '👁',
  custom: '✦'
}

export function AgentList() {
  const state = useStore($agentHub)
  const [showCreate, setShowCreate] = useState(false)

  const filtered = useMemo(() => {
    let list = state.agents
    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase()
      list = list.filter(a => a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q))
    }
    if (state.filterStatus !== 'all') {
      list = list.filter(a => a.status === state.filterStatus)
    }
    if (state.filterTemplate !== 'all') {
      list = list.filter(a => a.template === state.filterTemplate)
    }
    return list
  }, [state.agents, state.searchQuery, state.filterStatus, state.filterTemplate])

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center gap-3 border-b px-6 py-3">
        <Input
          placeholder="Search agents..."
          value={state.searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="max-w-xs font-mono text-sm"
        />
        <Select value={state.filterStatus} onValueChange={v => setFilterStatus(v as typeof state.filterStatus)}>
          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="running">Running</SelectItem>
            <SelectItem value="stopped">Stopped</SelectItem>
            <SelectItem value="paused">Paused</SelectItem>
            <SelectItem value="error">Error</SelectItem>
            <SelectItem value="created">Created</SelectItem>
          </SelectContent>
        </Select>
        <Select value={state.filterTemplate} onValueChange={v => setFilterTemplate(v as typeof state.filterTemplate)}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {TEMPLATES.map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="ml-auto flex gap-2">
          <Button onClick={() => setShowCreate(!showCreate)} variant="default" size="sm">
            Create Agent
          </Button>
        </div>
      </div>

      {showCreate && (
        <div className="grid grid-cols-4 gap-2 border-b p-4">
          {TEMPLATES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => { createAgent(key); setShowCreate(false) }}
              className="flex items-center gap-3 rounded-lg border p-3 text-left text-sm transition-all hover:border-primary/50 hover:bg-accent"
            >
              <span className="text-lg">{TEMPLATE_ICONS[key] || '✦'}</span>
              <div>
                <div className="font-medium">{label}</div>
                <div className="text-xs text-muted-foreground truncate">{TEMPLATE_DEFAULTS[key].description}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4">
        <div className="space-y-2">
          {filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">No agents found. Create one to get started.</p>
          ) : (
            filtered.map(agent => {
              const glyph = STATUS_GLYPH[agent.status] || STATUS_GLYPH.created
              return (
                <div key={agent.id} className="flex items-center gap-4 rounded-xl border p-4 transition-all hover:bg-accent/30">
                  <div className={cn('flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/5 ring-1 ring-primary/10 text-sm font-bold')}>
                    {TEMPLATE_ICONS[agent.template] || agent.avatar}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{agent.name}</span>
                      <span className={cn('h-2 w-2 rounded-full', glyph.color)} />
                      <span className="text-xs text-muted-foreground">{glyph.label}</span>
                      <Badge variant="outline" className="text-[10px] h-5">{TEMPLATE_LABELS[agent.template]}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {agent.description} · {agent.runCount} runs · Last: {agent.lastRunAt ? new Date(agent.lastRunAt).toLocaleDateString() : 'Never'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {agent.status === 'running' ? (
                      <Button variant="outline" size="sm" onClick={() => setAgentStatus(agent.id, 'stopped')}>Stop</Button>
                    ) : agent.status === 'paused' ? (
                      <Button variant="outline" size="sm" onClick={() => setAgentStatus(agent.id, 'running')}>Resume</Button>
                    ) : (
                      <Button variant="default" size="sm" onClick={() => setAgentStatus(agent.id, 'running')} className="bg-green-600 hover:bg-green-700">Run</Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => setEditingAgent(agent)}>Config</Button>
                    <Button variant="ghost" size="sm" onClick={() => duplicateAgent(agent.id)} title="Duplicate">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                      </svg>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => deleteAgent(agent.id)} className="text-destructive hover:text-destructive">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                      </svg>
                    </Button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
