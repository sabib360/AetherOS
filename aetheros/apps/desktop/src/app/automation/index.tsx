import { useStore } from '@nanostores/react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Codicon } from '@/components/ui/codicon'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import {
  $automation,
  createWorkflow,
  deleteWorkflow,
  duplicateWorkflow,
  setActiveTab,
  setActiveWorkflow,
  toggleWorkflowEnabled,
  undo,
  redo,
  resetCanvas,
  autoLayout,
  setShowMiniMap,
  setSnapToGrid,
  selectAll,
  deleteSelection,
  copySelection,
  pasteClipboard,
  type AutomationState,
} from '@/store/automation'

import { WorkflowCanvas } from './canvas/workflow-canvas'
import { NodePalette } from './panels/node-palette'
import { VariablesPanel } from './panels/variables-panel'
import { SecretsPanel } from './panels/secrets-panel'
import { WorkflowScheduler } from './panels/workflow-scheduler'
import { WorkflowHistory } from './panels/workflow-history'
import { TemplatesGallery } from './templates/templates-gallery'
import { MarketplaceView } from './templates/marketplace-view'
import { TriggerConfigModal } from './nodes/trigger-config'
import { ActionConfigModal } from './nodes/action-config'
import { ConditionConfigModal } from './nodes/condition-config'

type TabId = AutomationState['activeTab']

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'editor', label: 'Editor', icon: 'type-hierarchy' },
  { id: 'scheduler', label: 'Schedule', icon: 'calendar' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'templates', label: 'Templates', icon: 'library' },
  { id: 'secrets', label: 'Secrets', icon: 'lock' },
  { id: 'marketplace', label: 'Marketplace', icon: 'package' },
]

export function AutomationView() {
  const state = useStore($automation)
  const activeWorkflow = state.workflows.find(w => w.id === state.activeWorkflowId)
  const [workflowName, setWorkflowName] = useState('')
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null)

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
    if ((e.metaKey || e.ctrlKey) && e.key === 'z' && e.shiftKey) { e.preventDefault(); redo() }
    if ((e.metaKey || e.ctrlKey) && e.key === 'a') { e.preventDefault(); selectAll() }
    if ((e.metaKey || e.ctrlKey) && e.key === 'c') { e.preventDefault(); copySelection() }
    if ((e.metaKey || e.ctrlKey) && e.key === 'v') { e.preventDefault(); pasteClipboard() }
    if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelection() }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background" tabIndex={0} onKeyDown={handleKeyDown}>
      <header className="flex shrink-0 items-center justify-between border-b border-(--ui-stroke-tertiary) px-4 py-2">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold tracking-tight">Automation</h1>
          <Separator orientation="vertical" className="h-5" />
          <div className="flex items-center gap-1">
            {TABS.map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  state.activeTab === tab.id
                    ? 'bg-(--ui-control-hover-background) text-foreground'
                    : 'text-(--ui-text-tertiary) hover:text-foreground'
                )}
              >
                <Codicon name={tab.icon as any} size="0.875rem" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {state.activeTab === 'editor' && activeWorkflow && (
            <>
              <button
                type="button"
                onClick={() => setSnapToGrid(!state.snapToGrid)}
                className={cn('rounded p-1 text-(--ui-text-tertiary) hover:text-foreground', state.snapToGrid && 'text-foreground')}
                title="Toggle Snap to Grid"
              >
                <Codicon name="grid" size="0.875rem" />
              </button>
              <button
                type="button"
                onClick={() => setShowMiniMap(!state.showMiniMap)}
                className={cn('rounded p-1 text-(--ui-text-tertiary) hover:text-foreground', state.showMiniMap && 'text-foreground')}
                title="Toggle Mini Map"
              >
                <Codicon name="map" size="0.875rem" />
              </button>
              <button type="button" onClick={autoLayout} className="rounded p-1 text-(--ui-text-tertiary) hover:text-foreground" title="Auto Layout">
                <Codicon name="layout" size="0.875rem" />
              </button>
              <button type="button" onClick={resetCanvas} className="rounded p-1 text-(--ui-text-tertiary) hover:text-foreground" title="Reset View">
                <Codicon name="screen-normal" size="0.875rem" />
              </button>
              <Separator orientation="vertical" className="h-5" />
              <button type="button" onClick={undo} className="rounded p-1 text-(--ui-text-tertiary) hover:text-foreground" title="Undo">
                <Codicon name="undo" size="0.875rem" />
              </button>
              <button type="button" onClick={redo} className="rounded p-1 text-(--ui-text-tertiary) hover:text-foreground" title="Redo">
                <Codicon name="redo" size="0.875rem" />
              </button>
            </>
          )}
        </div>
      </header>

      <div className="flex items-center gap-2 border-b border-(--ui-stroke-tertiary) px-4 py-1.5">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Codicon name="run-all" size="1rem" className="text-(--ui-text-tertiary)" />
          <select
            value={state.activeWorkflowId ?? ''}
            onChange={e => setActiveWorkflow(e.target.value || null)}
            className="max-w-[240px] truncate rounded border-0 bg-transparent text-sm font-medium text-foreground focus:outline-none focus:ring-0"
          >
            {state.workflows.map(w => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          {activeWorkflow && (
            <span className={cn(
              'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium',
              activeWorkflow.enabled
                ? 'bg-green-500/10 text-green-400'
                : 'bg-(--ui-stroke-tertiary) text-(--ui-text-tertiary)'
            )}>
              {activeWorkflow.enabled ? 'Active' : 'Disabled'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowCreateDialog(true)}
            className="flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            <Codicon name="add" size="0.875rem" />
            New
          </button>
          {activeWorkflow && (
            <>
              <button
                type="button"
                onClick={() => toggleWorkflowEnabled(activeWorkflow.id)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  activeWorkflow.enabled
                    ? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
                    : 'bg-primary/10 text-primary hover:bg-primary/20'
                )}
              >
                {activeWorkflow.enabled ? 'Disable' : 'Enable'}
              </button>
              <button
                type="button"
                onClick={() => { const d = duplicateWorkflow(activeWorkflow.id); if (d) setActiveWorkflow(d.id) }}
                className="rounded-md px-2 py-1 text-xs text-(--ui-text-tertiary) hover:text-foreground"
              >
                <Codicon name="copy" size="0.875rem" />
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(activeWorkflow.id)}
                className="rounded-md px-2 py-1 text-xs text-(--ui-text-tertiary) hover:text-destructive"
              >
                <Codicon name="trash" size="0.875rem" />
              </button>
            </>
          )}
        </div>
      </div>

      {state.activeTab === 'editor' && (
        <div className="flex flex-1 overflow-hidden">
          {state.showNodePalette && <NodePalette />}
          <div className="relative flex-1 overflow-hidden">
            {activeWorkflow ? (
              <WorkflowCanvas />
            ) : (
              <div className="flex h-full items-center justify-center">
                <div className="text-center">
                  <Codicon name="run-all" size="2rem" className="mx-auto mb-3 text-(--ui-text-tertiary)" />
                  <p className="text-sm text-(--ui-text-tertiary)">No workflow selected</p>
                  <button
                    type="button"
                    onClick={() => setShowCreateDialog(true)}
                    className="mt-3 rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
                  >
                    Create Workflow
                  </button>
                </div>
              </div>
            )}
          </div>
          {state.showVariablesPanel && <VariablesPanel />}
          {state.showSecretsPanel && <SecretsPanel />}
        </div>
      )}

      {state.activeTab === 'scheduler' && <WorkflowScheduler />}
      {state.activeTab === 'history' && <WorkflowHistory />}
      {state.activeTab === 'templates' && <TemplatesGallery />}
      {state.activeTab === 'secrets' && <SecretsPanel />}
      {state.activeTab === 'marketplace' && <MarketplaceView />}

      {state.editingNodeId && activeWorkflow && (
        <>
          {activeWorkflow.nodes.find(n => n.id === state.editingNodeId)?.type === 'trigger' && (
            <TriggerConfigModal nodeId={state.editingNodeId} />
          )}
          {activeWorkflow.nodes.find(n => n.id === state.editingNodeId)?.type === 'action' && (
            <ActionConfigModal nodeId={state.editingNodeId} />
          )}
          {activeWorkflow.nodes.find(n => n.id === state.editingNodeId)?.type === 'condition' && (
            <ConditionConfigModal nodeId={state.editingNodeId} />
          )}
        </>
      )}

      {showCreateDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowCreateDialog(false)}>
          <div className="w-96 rounded-xl border bg-background p-6 shadow-xl" onClick={e => e.stopPropagation()}>
            <h2 className="mb-4 text-base font-semibold">Create Workflow</h2>
            <input
              autoFocus
              type="text"
              value={workflowName}
              onChange={e => setWorkflowName(e.target.value)}
              placeholder="Enter workflow name..."
              className="mb-4 w-full rounded-md border border-(--ui-stroke-tertiary) bg-(--ui-control-hover-background) px-3 py-2 text-sm text-foreground placeholder:text-(--ui-text-tertiary) focus:outline-none focus:ring-1 focus:ring-primary"
              onKeyDown={e => { if (e.key === 'Enter' && workflowName.trim()) { const w = createWorkflow(workflowName.trim()); setWorkflowName(''); setShowCreateDialog(false); setActiveWorkflow(w.id) } }}
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setShowCreateDialog(false); setWorkflowName('') }}>Cancel</Button>
              <Button size="sm" onClick={() => { if (workflowName.trim()) { const w = createWorkflow(workflowName.trim()); setWorkflowName(''); setShowCreateDialog(false); setActiveWorkflow(w.id) } }}>Create</Button>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowDeleteConfirm(null)}>
          <div className="w-80 rounded-xl border bg-background p-6 shadow-xl" onClick={e => e.stopPropagation()}>
            <h2 className="mb-2 text-base font-semibold">Delete Workflow?</h2>
            <p className="mb-4 text-sm text-(--ui-text-tertiary)">This action cannot be undone.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(null)}>Cancel</Button>
              <Button variant="destructive" size="sm" onClick={() => { deleteWorkflow(showDeleteConfirm); setShowDeleteConfirm(null) }}>Delete</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
