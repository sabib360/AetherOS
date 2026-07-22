"""Platform layer — Dashboard, Knowledge, Security, Observability, Desktop."""

from __future__ import annotations

import logging
from typing import Optional

from aetheros_platform.dashboard import (
    DashboardServer, WebSocketManager, WidgetRegistry,
    PanelManager, DashboardAPI,
)
from aetheros_platform.knowledge import (
    KnowledgeGraph, EntityExtractor, RelationMapper,
    CrossSessionMemory, SemanticSearch,
)
from aetheros_platform.security import (
    AuthManager, RBACManager, SessionManager,
    MFAManager, AuditLogger, KeyManager,
)
from aetheros_platform.observability import (
    MetricsCollector, Tracer, StructuredLogger,
    TelemetryPipeline, AnalyticsEngine,
)
from aetheros_platform.desktop import (
    DesktopBridge, WindowManager, TrayManager,
    NotificationService,
)

logger = logging.getLogger(__name__)

_initialized = False


def init_platform() -> None:
    global _initialized
    if _initialized:
        return
    logger.info("Initializing Platform layer...")

    platform = Platform()
    platform.init_all()
    _initialized = True
    logger.info("Platform layer initialized")


class Platform:
    def __init__(self):
        self.dashboard: Optional[DashboardAPI] = None
        self.knowledge: Optional[KnowledgeGraph] = None
        self.security: Optional[AuthManager] = None
        self.observability: Optional[MetricsCollector] = None
        self.desktop: Optional[DesktopBridge] = None

    def init_all(self):
        self.security = AuthManager()
        self.knowledge = KnowledgeGraph()
        self.observability = MetricsCollector()
        self.dashboard = DashboardAPI()
        self.desktop = DesktopBridge()

    def shutdown(self):
        if self.dashboard:
            self.dashboard.shutdown()
        if self.knowledge:
            self.knowledge.close()
        if self.security:
            self.security.close()
        if self.observability:
            self.observability.close()
        if self.desktop:
            self.desktop.close()


__all__ = [
    "init_platform", "Platform",
    "DashboardServer", "WebSocketManager", "WidgetRegistry",
    "PanelManager", "DashboardAPI",
    "KnowledgeGraph", "EntityExtractor", "RelationMapper",
    "CrossSessionMemory", "SemanticSearch",
    "AuthManager", "RBACManager", "SessionManager",
    "MFAManager", "AuditLogger", "KeyManager",
    "MetricsCollector", "Tracer", "StructuredLogger",
    "TelemetryPipeline", "AnalyticsEngine",
    "DesktopBridge", "WindowManager", "TrayManager",
    "NotificationService",
]
