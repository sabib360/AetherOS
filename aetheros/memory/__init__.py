"""
AetherOS Memory, Knowledge & Learning Engine.

The cognitive layer of the AetherOS operating system. Provides a unified
memory system that enables AetherOS to remember, organize, retrieve,
summarize, learn, and improve across conversations, projects, and
autonomous workflows.

Architecture
-----------
The memory system extends existing Aetheros memory infrastructure
(MemoryProvider ABC, MemoryManager, MemoryStore, kernel ContextManager)
with a structured multi-type memory, knowledge graph, retrieval engine,
learning engine, and reflection system.

    ┌────────────────────────────────────────────────────────┐
    │              MemoryManager (Unified Interface)          │
    │                                                         │
    │  ┌──────────┐  ┌──────────┐  ┌────────────────────┐   │
    │  │MemoryStore│  │Retrieval│  │KnowledgeGraph      │   │
    │  └────┬─────┘  └────┬─────┘  └────────┬───────────┘   │
    │       │              │                 │                │
    │  ┌────▼─────┐  ┌────▼─────┐  ┌────────▼───────────┐  │
    │  │ShortTerm │  │Semantic  │  │EntityIndex         │   │
    │  │LongTerm  │  │Episodic  │  │RelationshipIndex   │   │
    │  │Project   │  │Procedural│  │                    │   │
    │  │Workspace │  │Swarm     │  │                    │   │
    │  └──────────┘  └──────────┘  └────────────────────┘   │
    │       │              │                 │                │
    │  ┌────▼─────┐  ┌────▼─────┐  ┌────────▼───────────┐  │
    │  │Retention │  │Learning  │  │Summarizer          │   │
    │  │GC        │  │Reflection│  │Consolidation       │   │
    │  │          │  │Ranking   │  │                    │   │
    │  └──────────┘  └──────────┘  └────────────────────┘   │
    └────────────────────────────────────────────────────────┘
         │
         ▼
    ┌────────────────────────────────────────────────────────┐
    │              Existing Aetheros Systems                  │
    │  MemoryProvider │ MemoryManager │ MemoryStore           │
    │  Kernel Context │ SessionDB     │ File State            │
    └────────────────────────────────────────────────────────┘

Design Principles:
- Extends, never replaces existing systems
- Backward compatible
- Plugin-based extensibility
- Privacy and isolation by default
- Lazy loading and incremental indexing
"""

from memory.memory_manager import (
    MemoryManager,
    UnifiedMemoryConfig,
)
from memory.memory_store import MemoryStore, MemoryEntry, MemoryScope
from memory.retrieval import RetrievalEngine, RetrievalResult
from memory.embeddings import EmbeddingProvider, EmbeddingConfig
from memory.summarizer import Summarizer
from memory.episodic import EpisodicMemory
from memory.semantic import SemanticMemory
from memory.procedural import ProceduralMemory
from memory.workspace_memory import WorkspaceMemory
from memory.project_memory import ProjectMemory
from memory.long_term import LongTermMemory
from memory.short_term import ShortTermMemory
from memory.cache import MemoryCache
from memory.knowledge_graph import (
    KnowledgeGraph,
    KnowledgeNode,
    KnowledgeRelation,
    NodeType,
    RelationType,
)
from memory.entity_index import EntityIndex, Entity
from memory.relationship_index import RelationshipIndex
from memory.learning_engine import LearningEngine, LearningSample
from memory.reflection import ReflectionEngine, Reflection
from memory.consolidation import ConsolidationEngine
from memory.ranking import RankingEngine
from memory.retention import RetentionEngine, RetentionPolicy
from memory.garbage_collection import GarbageCollector
from memory.exporters import MemoryExporter
from memory.importers import MemoryImporter

__all__ = [
    "MemoryManager",
    "UnifiedMemoryConfig",
    "MemoryStore",
    "MemoryEntry",
    "MemoryScope",
    "RetrievalEngine",
    "RetrievalResult",
    "EmbeddingProvider",
    "EmbeddingConfig",
    "Summarizer",
    "EpisodicMemory",
    "SemanticMemory",
    "ProceduralMemory",
    "WorkspaceMemory",
    "ProjectMemory",
    "LongTermMemory",
    "ShortTermMemory",
    "MemoryCache",
    "KnowledgeGraph",
    "KnowledgeNode",
    "KnowledgeRelation",
    "NodeType",
    "RelationType",
    "EntityIndex",
    "Entity",
    "RelationshipIndex",
    "LearningEngine",
    "LearningSample",
    "ReflectionEngine",
    "Reflection",
    "ConsolidationEngine",
    "RankingEngine",
    "RetentionEngine",
    "RetentionPolicy",
    "GarbageCollector",
    "MemoryExporter",
    "MemoryImporter",
]
