from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Optional

from aetheros_automation.orchestrator.models import (
    Objective, Plan, PlanStep, OrchestrationTask,
    TaskType, TaskStatus, TaskPriority, RiskLevel,
    AgentRole, ExecutionGraph, GraphNode, GraphEdge, NodeType,
)

logger = logging.getLogger(__name__)


class TaskPlanner:
    def __init__(self, store=None):
        self.store = store

    async def create_plan(self, objective: Objective) -> Plan:
        plan = Plan(
            goal=objective.goal,
            status="pending",
            created_at=time.time(),
            metadata={
                "context": objective.context,
                "constraints": objective.constraints,
                "priority": objective.priority.value if hasattr(objective.priority, 'value') else str(objective.priority),
                "output_format": objective.output_format,
                "max_budget": objective.max_budget,
            },
        )
        await self._analyze_objective(plan, objective)
        steps = await self._decompose(objective)
        plan.steps = steps
        tasks = await self._steps_to_tasks(steps)
        plan.tasks = tasks
        plan.dependencies = self._compute_dependencies(tasks)
        plan.required_tools = self._compute_required_tools(tasks)
        plan.required_agents = list(set(t.agent_role for t in tasks))
        plan.required_permissions = self._compute_required_permissions(tasks)
        plan.estimated_time = sum(s.estimated_duration for s in steps)
        plan.estimated_cost = sum(s.estimated_cost for s in steps)
        plan.risk_level = self._compute_risk_level(tasks)
        return plan

    async def _analyze_objective(self, plan: Plan, objective: Objective) -> None:
        pass

    async def _decompose(self, objective: Objective) -> list[PlanStep]:
        steps: list[PlanStep] = []
        goal_lower = objective.goal.lower()
        sentences = [s.strip() for s in goal_lower.replace("?", ".").replace("!", ".").split(".") if s.strip()]
        known_steps: list[tuple[str, AgentRole, list[str], bool]] = []

        research_keywords = ["research", "investigate", "search", "find", "look up", "gather", "collect", "explore"]
        analysis_keywords = ["analyze", "analyse", "compare", "evaluate", "assess", "examine", "review"]
        coding_keywords = ["code", "write", "program", "implement", "build", "develop", "create", "script"]
        data_keywords = ["data", "extract", "process", "transform", "aggregate", "compute", "calculate"]
        file_keywords = ["save", "write file", "create file", "export", "output", "store", "persist"]
        browser_keywords = ["browse", "navigate", "visit", "open page", "web", "website", "url", "http"]
        communication_keywords = ["email", "send", "message", "notify", "communicate", "share", "post"]
        creative_keywords = ["design", "create", "generate", "write content", "draft", "compose", "illustrate"]
        planning_keywords = ["plan", "organize", "coordinate", "manage", "schedule", "arrange"]
        security_keywords = ["security", "audit", "verify", "validate", "check", "inspect", "scan"]

        for sentence in sentences:
            if not sentence:
                continue
            role = AgentRole.GENERAL
            tools: list[str] = []
            parallelizable = False

            if any(kw in sentence for kw in research_keywords):
                role = AgentRole.RESEARCH
                tools = ["web_search", "web_extract", "read_file"]
            elif any(kw in sentence for kw in analysis_keywords):
                role = AgentRole.DATA
                tools = ["read_file", "search_files", "run_terminal"]
            elif any(kw in sentence for kw in coding_keywords):
                role = AgentRole.CODING
                tools = ["read_file", "write_file", "run_terminal", "search_files", "patch"]
            elif any(kw in sentence for kw in data_keywords):
                role = AgentRole.DATA
                tools = ["read_file", "search_files", "run_terminal", "web_search"]
            elif any(kw in sentence for kw in file_keywords):
                role = AgentRole.FILE
                tools = ["write_file", "read_file", "file_operations"]
            elif any(kw in sentence for kw in browser_keywords):
                role = AgentRole.BROWSER
                tools = ["browser_navigate", "browser_click", "browser_extract", "web_search"]
            elif any(kw in sentence for kw in communication_keywords):
                role = AgentRole.COMMUNICATION
                tools = ["send_message", "send_email"]
            elif any(kw in sentence for kw in creative_keywords):
                role = AgentRole.CREATIVE
                tools = ["read_file", "write_file", "image_generation"]
            elif any(kw in sentence for kw in planning_keywords):
                role = AgentRole.PLANNING
            elif any(kw in sentence for kw in security_keywords):
                role = AgentRole.SECURITY

            known_steps.append((sentence, role, tools, parallelizable))

        for i, (desc, role, tools, parallel) in enumerate(known_steps):
            risk = RiskLevel.LOW
            if role in (AgentRole.SECURITY, AgentRole.COMMUNICATION):
                risk = RiskLevel.MEDIUM
            requires_approval = role == AgentRole.COMMUNICATION
            step = PlanStep(
                description=desc[:80],
                agent_role=role,
                tools=tools,
                dependencies=[known_steps[j][0] for j in range(i) if j < i and not known_steps[j][3]] if i > 0 else [],
                estimated_duration=60.0,
                estimated_cost=0.01,
                risk_level=risk,
                requires_approval=requires_approval,
                parallelizable=parallel,
            )
            steps.append(step)

        if not steps:
            steps.append(PlanStep(
                description=objective.goal[:80],
                agent_role=AgentRole.GENERAL,
                estimated_duration=60.0,
            ))

        return steps

    async def _steps_to_tasks(self, steps: list[PlanStep]) -> list[OrchestrationTask]:
        tasks: list[OrchestrationTask] = []
        for step in steps:
            task_type = TaskType.PARALLEL if step.parallelizable else TaskType.SEQUENTIAL
            task = OrchestrationTask(
                name=step.description[:60],
                description=step.description,
                task_type=task_type,
                agent_role=step.agent_role,
                tools=step.tools,
                estimated_duration=step.estimated_duration,
                estimated_cost=step.estimated_cost,
                risk_level=step.risk_level,
                requires_approval=step.requires_approval,
                max_retries=step.retry_count or 3,
            )
            tasks.append(task)
        for i in range(1, len(tasks)):
            for j in range(i):
                if tasks[j].id not in tasks[i].dependencies:
                    if not tasks[j].task_type == TaskType.PARALLEL:
                        tasks[i].dependencies.append(tasks[j].id)
        return tasks

    def _compute_dependencies(self, tasks: list[OrchestrationTask]) -> dict[str, list[str]]:
        return {t.id: list(t.dependencies) for t in tasks}

    def _compute_required_tools(self, tasks: list[OrchestrationTask]) -> list[str]:
        tools: list[str] = []
        for t in tasks:
            for tool in t.tools:
                if tool not in tools:
                    tools.append(tool)
        return tools

    def _compute_required_permissions(self, tasks: list[OrchestrationTask]) -> list[str]:
        permissions: list[str] = []
        for t in tasks:
            if t.agent_role == AgentRole.COMMUNICATION and "send_email" not in permissions:
                permissions.append("send_email")
            if t.agent_role == AgentRole.FILE and "filesystem_write" not in permissions:
                permissions.append("filesystem_write")
            if t.agent_role == AgentRole.BROWSER and "browser" not in permissions:
                permissions.append("browser")
            if t.agent_role == AgentRole.SECURITY and "security" not in permissions:
                permissions.append("security")
        return permissions

    def _compute_risk_level(self, tasks: list[OrchestrationTask]) -> RiskLevel:
        max_risk = RiskLevel.LOW
        for t in tasks:
            risk_values = {RiskLevel.LOW: 0, RiskLevel.MEDIUM: 1, RiskLevel.HIGH: 2, RiskLevel.CRITICAL: 3}
            t_val = risk_values.get(t.risk_level, 0)
            max_val = risk_values.get(max_risk, 0)
            if t_val > max_val:
                max_risk = t.risk_level
        return max_risk
