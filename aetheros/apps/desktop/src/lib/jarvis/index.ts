export type * from './types'

export { analyzeIntent, executePipeline } from './core/ai-core'
export type { PipelineResult } from './core/ai-core'

export { createExecutionPlan, getPlanSummary, getNextPendingSteps, hasParallelSteps, estimateCompletion } from './planner/execution-planner'

export { analyzeContext, generateSuggestions, validateStep, reflectOnExecution, generateSmartSuggestion } from './reasoner/reasoner'
export type { ReasoningContext, ReasoningSuggestion } from './reasoner/reasoner'

export { AGENT_DEFINITIONS, getAgentDefinition, selectAgentForStep, createAgentTask, updateAgentProgress, completeAgentTask, failAgentTask, cancelAgentTask, getActiveAgents, canSpawnAgent } from './orchestrator/agent-orchestrator'

export { selectModel, getModelFallbackChain, getModelInfo, listAvailableModels, isModelAvailable } from './models/model-router'

export { createBackgroundJob, startJob, updateJobProgress, completeJob, failJob, pauseJob, resumeJob, cancelJob, retryJob, getJob, getAllJobs, getRunningJobs, getJobCount } from './background/job-manager'

export { createMemory, updateMemory, deleteMemory, getMemory, listMemories, addRelation, removeRelation, getRelatedNodes, searchMemory, getMemoryStats, findPath, seedMemoryGraph } from './memory/memory-graph'

export { registerHealthCheck, updateHealthCheck, registerRecoveryHandler, assessSystemHealth, getSystemHealth, getAllHealthChecks, fetchSystemStatus, initializeMonitoring } from './monitoring/health-monitor'

export { createRule, updateRule, deleteRule, getRule, listRules, executeRule, parseNaturalLanguageRule, initializeAutomation } from './automation/automation-engine'

export { getWorkspaceContext, updateWorkspaceContext, onWorkspaceContextChange, trackOpenFile, trackCommand, buildContextPrompt, autoDetectWorkspace } from './workspace/workspace-awareness'

export { getSecurityPolicy, updateSecurityPolicy, requestPermission, approvePermission, denyPermission, getPendingRequests, getAuditLog } from './security/security-manager'

// --- Phase 4: Jarvis Engine ---
export { initializeJarvisEngine, shutdownJarvisEngine, isEngineInitialized } from './core/startup'
export { startEngine, stopEngine, pauseEngine, resumeEngine, getEngineState, executeCommand, onStateChange } from './core/engine'
export type { EnginePhase as JarvisEnginePhase } from './core/engine'
export { getContext, updateContext, logAction, markIdle, resetContext } from './core/context'
export type { JarvisContext } from './core/context'
export { startObserver, stopObserver, onEvent, emitEvent, getRecentEvents, recordUserActivity, simulateEvent } from './core/observer'
export type { ObserverEvent, ObserverEventType, ObserverHandler } from './core/observer'
export { reason, getReasoningRules } from './core/reasoning'
export type { ReasoningResult, ReasoningSuggestion as ReasoningSuggestionResult } from './core/reasoning'
export { remember, recall, forget, searchMemory as searchCoreMemory, getAllMemory, getMemoryStats as getCoreMemoryStats, clearMemory, seedCoreMemory } from './core/memory'
export { createGraph, addNode, startGraph, getReadyNodes, updateNodeStatus, updateNodeProgress, getGraphStatus, getGraph, getAllGraphs, cancelGraph, pauseNode, resumeNode, retryNode, createResearchPlan, createCodePlan, createDeployPlan } from './core/planner'
export type { TaskNode, TaskGraph, TaskStatus as PlannerTaskStatus } from './core/planner'
export { executeTask, completeTask as completeExecutorTask, failTask as failExecutorTask, getTask, getActiveTasks, getAllTasks as getAllExecutorTasks, cancelTask as cancelExecutorTask, isCapabilityAvailable, setCapabilityAvailable, getCapabilityAvailability } from './core/executor'
export type { ExecutorTask, ExecutorCapability } from './core/executor'
export { setAutonomy, isAutonomous, getAutonomyLevel, getAutonomyState, getPendingSuggestions, acceptSuggestion, rejectSuggestion, clearSuggestions, startAutonomy, stopAutonomy } from './core/autonomy'
export type { AutonomyLevel } from './core/autonomy'
export { notify, onNotification, getNotifications, markRead, markAllRead, clearNotifications as clearEngineNotifications, getUnreadCount, getNotificationStats } from './core/notifications'
export type { JarvisNotification, NotificationLevel, NotificationSource } from './core/notifications'
export { createTask as createBackgroundTask, updateProgress as updateBgProgress, completeTask as completeBgTask, failTask as failBgTask, pauseTask as pauseBgTask, resumeTask as resumeBgTask, cancelTask as cancelBgTask, retryTask as retryBgTask, getTask as getBgTask, getAllTasks as getAllBgTasks, getRunningTasks, getQueuedTasks, getTaskStats } from './core/task-manager'
export type { BackgroundTask, BackgroundTaskStatus, BackgroundTaskType } from './core/task-manager'
export { schedule, unschedule, onTick, getJobs, getJob as getScheduledJob, enableJob, disableJob, runJobNow, startScheduler, stopScheduler, seedDefaultJobs } from './core/scheduler'
export type { ScheduledJob } from './core/scheduler'
export { loadBuiltinSkills, getSkill, getAllSkills, getSkillsByCategory, enableSkill, disableSkill, getSkillStats } from './core/skills'
export type { Skill } from './core/skills'

// --- Backend Bridge ---
export {
  jarvisBridge, connectToBackend, sendCommand, addMemory, getGraphs,
  getExecutorTasks, getObserverEvents, getSchedulerJobs, checkHealth,
  startEngine as bridgeStartEngine, stopEngine as bridgeStopEngine,
  pauseEngine as bridgePauseEngine, resumeEngine as bridgeResumeEngine,
  setAutonomy as bridgeSetAutonomy, getMemory as bridgeGetMemory,
  getNotifications as bridgeGetNotifications, getPendingSuggestions as bridgeGetPendingSuggestions,
  acceptSuggestion as bridgeAcceptSuggestion, rejectSuggestion as bridgeRejectSuggestion,
  getContext as bridgeGetContext,
} from './core/backend-bridge'
