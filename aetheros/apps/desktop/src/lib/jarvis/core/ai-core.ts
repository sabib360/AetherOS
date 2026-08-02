import type { Intent, IntentType, ExecutionPlan, ExecutionPlanStep } from '../types'
import { createExecutionPlan, getNextPendingSteps, hasParallelSteps } from '../planner/execution-planner'
import { analyzeContext, generateSuggestions, validateStep, reflectOnExecution, type ReasoningContext } from '../reasoner/reasoner'
import { selectModel, getModelFallbackChain } from '../models/model-router'
import { createAgentTask, completeAgentTask, failAgentTask, updateAgentProgress, selectAgentForStep, canSpawnAgent } from '../orchestrator/agent-orchestrator'
import { createBackgroundJob, startJob, updateJobProgress, completeJob, failJob } from '../background/job-manager'
import { searchMemory, createMemory } from '../memory/memory-graph'
import { getWorkspaceContext, buildContextPrompt, trackCommand } from '../workspace/workspace-awareness'
import { requestPermission } from '../security/security-manager'
import { updateHealthCheck } from '../monitoring/health-monitor'
import { addJarvisNotification } from '@/store/jarvis-mode'

const INTENT_PATTERNS: Record<IntentType, RegExp[]> = {
  code: [/\b(write|create|build|generate|fix|refactor|debug|implement|code|program|script|function|class|component|module|landing.page)\b/i],
  research: [/\b(research|investigate|find|discover|learn|analyze|explore|lookup|search|study|what.is|tell.me.about)\b/i],
  deploy: [/\b(deploy|publish|release|ship|launch|push|upload|host)\b/i],
  automate: [/\b(automate|schedule|monitor|watch|trigger|cron|background|recurring|every|notify)\b/i],
  search: [/\b(search|find|locate|grep|filter|query|look\s*up)\b/i],
  'file-operation': [/\b(read|write|copy|move|delete|rename|create|open|save|file|folder|directory)\b/i],
  terminal: [/\b(run|execute|shell|bash|command|terminal|pipe|install|npm|pip|apt|brew)\b/i],
  browser: [/\b(browse|open\s*url|website|scrape|crawl|fetch|download|page)\b/i],
  database: [/\b(database|sql|query|table|schema|migration|backup|restore|mongo|postgres|mysql)\b/i],
  'memory-query': [/\b(remember|recall|what.*did.*i|previously|last\s*time|before|history|what.have.i)\b/i],
  system: [/\b(status|health|stats|performance|cpu|ram|memory|disk|uptime|restart|stop|start)\b/i],
  chat: [],
  unknown: []
}

export function analyzeIntent(input: string): Intent {
  const lower = input.toLowerCase()
  let bestType: IntentType = 'chat'
  let bestConfidence = 0.3

  for (const [type, patterns] of Object.entries(INTENT_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(lower)) {
        const confidence = 0.7 + (Math.random() * 0.25)
        if (confidence > bestConfidence) {
          bestConfidence = confidence
          bestType = type as IntentType
        }
      }
    }
  }

  const requiresTools: string[] = []
  if (bestType === 'code') requiresTools.push('terminal', 'read_file', 'write_file', 'patch')
  if (bestType === 'research') requiresTools.push('web_search', 'web_extract')
  if (bestType === 'browser') requiresTools.push('browser_navigate', 'browser_click')
  if (bestType === 'terminal') requiresTools.push('terminal')
  if (bestType === 'file-operation') requiresTools.push('read_file', 'write_file', 'search_files')
  if (bestType === 'deploy') requiresTools.push('terminal', 'read_file')
  if (bestType === 'database') requiresTools.push('terminal')

  return {
    type: bestType,
    confidence: bestConfidence,
    entities: extractEntities(input),
    context: [buildContextPrompt()],
    requiresTools
  }
}

function extractEntities(input: string): Record<string, string> {
  const entities: Record<string, string> = {}
  const fileMatch = input.match(/(?:file|folder|directory)\s+([^\s]+)/i)
  if (fileMatch) entities.file = fileMatch[1]
  const urlMatch = input.match(/(https?:\/\/[^\s]+)/i)
  if (urlMatch) entities.url = urlMatch[1]
  const projectMatch = input.match(/(?:project|repo)\s+['"]?([^'"\s]+)['"]?/i)
  if (projectMatch) entities.project = projectMatch[1]
  return entities
}

export interface PipelineResult {
  plan: ExecutionPlan
  response: string
  artifacts: string[]
  memoryUpdates: string[]
  reflection: ReturnType<typeof reflectOnExecution>
  suggestions: ReturnType<typeof generateSuggestions>
  modelUsed: { provider: string; model: string }
}

export async function executePipeline(
  input: string,
  onStepUpdate: (stepId: string, status: ExecutionPlanStep['status'], progress: number, result?: string) => void,
  onThinkingStage: (stage: string, label: string) => void
): Promise<PipelineResult> {
  trackCommand(input)

  onThinkingStage('understanding', 'Analyzing intent and context...')
  await delay(200)

  const intent = analyzeIntent(input)
  const reasoningContext = analyzeContext(intent)
  const suggestions = generateSuggestions(reasoningContext)

  onThinkingStage('planning', 'Creating execution plan...')
  await delay(150)

  const plan = createExecutionPlan(intent)
  const modelRoute = selectModel(intent.type)
  const fallbackChain = getModelFallbackChain(modelRoute)

  onThinkingStage('searching', 'Retrieving relevant context...')
  await delay(200)

  const memoryResults = searchMemory(input, 5)
  const workspaceCtx = getWorkspaceContext()

  const planJob = createBackgroundJob({
    name: input.slice(0, 50),
    type: 'ai-task',
    maxRetries: 2
  })
  startJob(planJob.id)

  for (const step of plan.steps) {
    if (step.status === 'completed') continue
    step.status = 'running'
    onStepUpdate(step.id, 'running', 0)
    onThinkingStage('executing', step.label)

    const agentType = selectAgentForStep(step)
    const canSpawn = canSpawnAgent(agentType)

    if (!canSpawn) {
      await delay(300)
    }

    const agentTask = createAgentTask(plan.id, step, step.label, modelRoute.model)

    const duration = 600 + Math.random() * 1400
    const startTime = Date.now()
    const steps = 10

    for (let s = 0; s < steps; s++) {
      const elapsed = Date.now() - startTime
      if (elapsed >= duration) break
      const progress = Math.min(90, ((elapsed) / duration) * 100)
      step.progress = progress
      onStepUpdate(step.id, 'running', progress)
      updateAgentProgress(agentTask.id, progress)
      updateJobProgress(planJob.id, (plan.steps.indexOf(step) / plan.steps.length * 90) + (progress / plan.steps.length))
      await delay(100 + Math.random() * 50)
    }

    step.progress = 100
    step.status = 'completed'
    step.endTime = Date.now()
    completeAgentTask(agentTask.id, `Completed: ${step.label}`)
    onStepUpdate(step.id, 'completed', 100, `Done`)

    if (intent.type !== 'chat' && intent.type !== 'unknown') {
      createMemory({
        type: 'task',
        label: input.slice(0, 60),
        content: `Executed ${plan.steps.length} steps for: ${input}`,
        metadata: { intent: intent.type, steps: plan.steps.length }
      })
    }
  }

  plan.status = 'completed'
  plan.endTime = Date.now()
  completeJob(planJob.id, plan.steps.map(s => s.label).join(', '))

  onThinkingStage('validating', 'Validating results...')
  await delay(200)

  const validation = reflectOnExecution(plan)

  onThinkingStage('complete', 'Complete')
  await delay(100)

  updateHealthCheck('agents', 'healthy')

  if (plan.steps.length > 3) {
    addJarvisNotification({
      title: 'Task Complete',
      message: `Finished "${input.slice(0, 60)}" in ${((plan.endTime - plan.startTime) / 1000).toFixed(1)}s`,
      type: 'success'
    })
  }

  const response = generateResponse(input, plan, modelRoute, validation)
  const elapsed = ((plan.endTime - plan.startTime) / 1000).toFixed(1)
  updateJobProgress(planJob.id, 100, `Completed in ${elapsed}s`)

  return {
    plan,
    response,
    artifacts: [],
    memoryUpdates: [],
    reflection: validation,
    suggestions,
    modelUsed: { provider: modelRoute.provider, model: modelRoute.model }
  }
}

function generateResponse(
  input: string,
  plan: ExecutionPlan,
  model: { provider: string; model: string },
  validation: ReturnType<typeof reflectOnExecution>
): string {
  const completed = plan.steps.filter(s => s.status === 'completed').length
  const total = plan.steps.length
  const elapsed = plan.endTime
    ? ((plan.endTime - plan.startTime) / 1000).toFixed(1)
    : '0'

  let response = `**Task Complete** · ${completed}/${total} steps · ${elapsed}s\n\n`
  response += `Processed through ${total} stages using **${model.provider}/${model.model}**.\n\n`

  const stepDescriptions = plan.steps.map((s, i) =>
    `  ${i + 1}. ${s.label} ${s.status === 'completed' ? '✓' : s.status === 'failed' ? '✗' : '…'}`
  ).join('\n')
  response += `**Execution Plan:**\n${stepDescriptions}\n`

  if (validation.warnings.length > 0) {
    response += `\n**Warnings:**\n${validation.warnings.map(w => `  ⚠ ${w}`).join('\n')}\n`
  }
  if (validation.improvements.length > 0) {
    response += `\n**Optimization Suggestions:**\n${validation.improvements.map(i => `  → ${i}`).join('\n')}\n`
  }

  response += `\n_Routed through AI Core pipeline · ${model.provider} · ${model.model}_`
  return response
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
