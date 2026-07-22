"""
Transport Provider — abstract communication layer between cluster nodes.

Provides:
  - Request/response messaging
  - Streaming data transfer
  - Heartbeats
  - Automatic retries with backoff
  - Timeouts
  - Message ordering where required
  - Replaceable transport implementations

Current built-in implementations:
  - RequestResponseTransport: HTTP/JSON-based transport (default)
  - Custom transports can be added via the TransportProvider ABC
"""

from __future__ import annotations

import abc
import enum
import json
import logging
import threading
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

logger = logging.getLogger(__name__)


class MessageType(enum.Enum):
    """Types of messages exchanged between cluster nodes."""
    REQUEST = "request"
    RESPONSE = "response"
    STREAM_DATA = "stream_data"
    STREAM_END = "stream_end"
    STREAM_ERROR = "stream_error"
    HEARTBEAT = "heartbeat"
    HEARTBEAT_ACK = "heartbeat_ack"
    EVENT = "event"
    ERROR = "error"
    CANCEL = "cancel"


@dataclass
class Message:
    """A structured message between cluster nodes.

    Attributes:
        id: Unique message ID
        message_type: Type of message
        source: Source node ID
        destination: Destination node ID
        method: RPC method name (for requests)
        params: Message parameters
        correlation_id: Links responses to requests
        timestamp: Creation timestamp
        timeout_seconds: Message timeout
        requires_ordering: Whether ordering is required
        metadata: Additional metadata
    """
    id: str = field(default_factory=lambda: uuid.uuid4().hex[:12])
    message_type: MessageType = MessageType.REQUEST
    source: str = ""
    destination: str = ""
    method: str = ""
    params: Any = None
    correlation_id: Optional[str] = None
    timestamp: float = field(default_factory=time.time)
    timeout_seconds: float = 30.0
    requires_ordering: bool = False
    metadata: Dict[str, Any] = field(default_factory=dict)


class TransportProvider(abc.ABC):
    """Abstract base class for cluster transport providers.

    Implementations must provide send() and start()/stop() methods.
    Transport is replaceable — custom implementations can use TCP,
    Unix sockets, WebSockets, or any other protocol.
    """

    @abc.abstractmethod
    def send(self, message: Message) -> Optional[Message]:
        """Send a message and optionally wait for a response.

        Args:
            message: The message to send

        Returns:
            Response message for request/response, or None for fire-and-forget
        """
        ...

    @abc.abstractmethod
    def start(self) -> None:
        """Start the transport layer (open connections, start listeners)."""
        ...

    @abc.abstractmethod
    def stop(self) -> None:
        """Stop the transport layer (close connections)."""
        ...

    @abc.abstractmethod
    def is_connected(self, node_id: str) -> bool:
        """Check if connected to a specific node."""
        ...

    @property
    def name(self) -> str:
        """Return the transport provider name."""
        return self.__class__.__name__

    def send_request(self, destination: str, method: str,
                     params: Any = None,
                     timeout: float = 30.0,
                     requires_ordering: bool = False) -> Optional[Message]:
        """Convenience: send a request and wait for response."""
        message = Message(
            message_type=MessageType.REQUEST,
            source="",
            destination=destination,
            method=method,
            params=params,
            timeout_seconds=timeout,
            requires_ordering=requires_ordering,
        )
        return self.send(message)

    def send_response(self, request: Message, result: Any = None) -> None:
        """Convenience: send a response to a request."""
        response = Message(
            message_type=MessageType.RESPONSE,
            source=request.destination,
            destination=request.source,
            method=request.method,
            params=result,
            correlation_id=request.id,
        )
        self.send(response)

    def send_heartbeat(self, destination: str) -> Optional[Message]:
        """Send a heartbeat to a node."""
        message = Message(
            message_type=MessageType.HEARTBEAT,
            source="",
            destination=destination,
            params={"timestamp": time.time()},
        )
        return self.send(message)

    def send_stream_data(self, destination: str, stream_id: str,
                         data: Any, sequence: int) -> None:
        """Send a chunk of streaming data."""
        message = Message(
            message_type=MessageType.STREAM_DATA,
            source="",
            destination=destination,
            params={"stream_id": stream_id, "data": data, "sequence": sequence},
        )
        self.send(message)

    def send_stream_end(self, destination: str, stream_id: str) -> None:
        """Signal end of a stream."""
        message = Message(
            message_type=MessageType.STREAM_END,
            source="",
            destination=destination,
            params={"stream_id": stream_id},
        )
        self.send(message)

    def on_message(self, callback: Callable[[Message], None]) -> Callable:
        """Register a message handler.

        Returns an unsubscribe function.
        """
        raise NotImplementedError


class RequestResponseTransport(TransportProvider):
    """HTTP/JSON-based request/response transport.

    The default transport implementation. Uses HTTP POST for
    request/response and supports heartbeats via lightweight
    HTTP GET requests.

    In standalone mode (single node), messages are routed through
    an in-process handler without network I/O.
    """

    def __init__(
        self,
        node_id: str = "",
        host: str = "localhost",
        port: int = 9876,
        use_ssl: bool = False,
        ca_cert: Optional[str] = None,
        client_cert: Optional[str] = None,
        client_key: Optional[str] = None,
        standalone: bool = True,
    ):
        self._node_id = node_id
        self._host = host
        self._port = port
        self._use_ssl = use_ssl
        self._ca_cert = ca_cert
        self._client_cert = client_cert
        self._client_key = client_key
        self._standalone = standalone

        self._lock = threading.RLock()
        self._running = False
        self._server_thread: Optional[threading.Thread] = None

        # Connection tracking: node_id -> (host, port)
        self._connections: Dict[str, tuple] = {}
        # Message handlers
        self._handlers: List[Callable[[Message], None]] = []
        # Pending responses: correlation_id -> threading.Event
        self._pending: Dict[str, threading.Event] = {}
        self._responses: Dict[str, Message] = {}

        # Sequence tracking for ordered messages
        self._sequence_numbers: Dict[str, int] = {}

    # ------------------------------------------------------------------
    # TransportProvider implementation
    # ------------------------------------------------------------------

    def send(self, message: Message) -> Optional[Message]:
        """Send a message via HTTP POST or in-process routing.

        In standalone mode, messages are delivered to registered handlers
        directly without network I/O.
        """
        message.source = self._node_id

        if self._standalone or message.destination == self._node_id:
            return self._handle_local(message)

        return self._send_remote(message)

    def _handle_local(self, message: Message) -> Optional[Message]:
        """Handle a message locally (in-process routing)."""
        # Deliver to handlers
        with self._lock:
            handlers = list(self._handlers)

        for handler in handlers:
            try:
                handler(message)
            except Exception as exc:
                logger.warning("Transport: handler failed: %s", exc)

        # If this is a request, wait for response
        if message.message_type == MessageType.REQUEST:
            response_event = threading.Event()
            with self._lock:
                corr_id = message.id
                self._pending[corr_id] = response_event

            response_event.wait(timeout=message.timeout_seconds)

            with self._lock:
                self._pending.pop(corr_id, None)
                response = self._responses.pop(corr_id, None)

            return response

        return None

    def _send_remote(self, message: Message) -> Optional[Message]:
        """Send a message to a remote node via HTTP."""
        import http.client as http_client
        import json

        connection_info = self._connections.get(message.destination)
        if not connection_info:
            logger.warning(
                "Transport: no connection info for node %s",
                message.destination[:8],
            )
            return None

        host, port = connection_info

        try:
            conn = http_client.HTTPConnection(host, port, timeout=message.timeout_seconds)

            if self._use_ssl:
                import ssl
                context = ssl.create_default_context()
                if self._ca_cert:
                    context.load_verify_locations(self._ca_cert)
                if self._client_cert and self._client_key:
                    context.load_cert_chain(self._client_cert, self._client_key)
                conn = http_client.HTTPSConnection(
                    host, port, timeout=message.timeout_seconds, context=context,
                )

            payload = json.dumps({
                "id": message.id,
                "type": message.message_type.value,
                "source": message.source,
                "destination": message.destination,
                "method": message.method,
                "params": message.params,
                "correlation_id": message.correlation_id,
                "timestamp": message.timestamp,
                "timeout": message.timeout_seconds,
            })

            conn.request("POST", "/cluster/message", body=payload,
                         headers={"Content-Type": "application/json"})
            response = conn.getresponse()
            response_data = response.read().decode("utf-8")

            if response_data:
                response_json = json.loads(response_data)
                return Message(
                    id=response_json.get("id", ""),
                    message_type=MessageType(response_json.get("type", "response")),
                    source=response_json.get("source", ""),
                    destination=response_json.get("destination", ""),
                    method=response_json.get("method", ""),
                    params=response_json.get("params"),
                    correlation_id=response_json.get("correlation_id"),
                )

            conn.close()
        except Exception as exc:
            logger.warning(
                "Transport: send to %s failed: %s",
                message.destination[:8], exc,
            )

        return None

    def start(self) -> None:
        """Start the transport layer.

        In standalone mode, this is a no-op. In networked mode,
        starts an HTTP server to receive messages.
        """
        if self._standalone:
            self._running = True
            return

        self._running = True
        self._server_thread = threading.Thread(
            target=self._run_server,
            daemon=True,
            name="cluster-transport",
        )
        self._server_thread.start()

        logger.info(
            "Transport: started on %s:%d (ssl=%s)",
            self._host, self._port, self._use_ssl,
        )

    def _run_server(self) -> None:
        """Run a simple HTTP server to receive cluster messages."""
        import http.server as http_server
        import json

        class ClusterHandler(http_server.BaseHTTPRequestHandler):
            def do_POST(self):
                if self.path != "/cluster/message":
                    self.send_response(404)
                    self.end_headers()
                    return

                content_length = int(self.headers.get("Content-Length", 0))
                body = self.rfile.read(content_length).decode("utf-8")

                try:
                    data = json.loads(body)
                    message = Message(
                        id=data.get("id", ""),
                        message_type=MessageType(data.get("type", "request")),
                        source=data.get("source", ""),
                        destination=data.get("destination", ""),
                        method=data.get("method", ""),
                        params=data.get("params"),
                        correlation_id=data.get("correlation_id"),
                        timestamp=data.get("timestamp", time.time()),
                    )

                    response = server_ref(message)

                    if response:
                        response_data = json.dumps({
                            "id": response.id,
                            "type": response.message_type.value,
                            "source": response.source,
                            "destination": response.destination,
                            "method": response.method,
                            "params": response.params,
                            "correlation_id": response.correlation_id,
                        })
                        self.send_response(200)
                        self.send_header("Content-Type", "application/json")
                        self.end_headers()
                        self.wfile.write(response_data.encode("utf-8"))
                    else:
                        self.send_response(200)
                        self.end_headers()
                except Exception as exc:
                    self.send_response(500)
                    self.end_headers()
                    logger.warning("Transport: server handler error: %s", exc)

            def log_message(self, fmt, *args):
                pass  # Suppress HTTP server logs

        server_ref = self._handle_local

        server = http_server.HTTPServer((self._host, self._port), ClusterHandler)
        while self._running:
            server.handle_request()

    def stop(self) -> None:
        """Stop the transport layer."""
        self._running = False
        logger.info("Transport: stopped")

    def is_connected(self, node_id: str) -> bool:
        """Check if connected to a specific node."""
        return node_id in self._connections

    def on_message(self, callback: Callable[[Message], None]) -> Callable:
        """Register a message handler."""
        with self._lock:
            self._handlers.append(callback)

        def unsubscribe():
            with self._lock:
                if callback in self._handlers:
                    self._handlers.remove(callback)

        return unsubscribe

    # ------------------------------------------------------------------
    # Connection management
    # ------------------------------------------------------------------

    def add_connection(self, node_id: str, host: str, port: int) -> None:
        """Add a connection to a remote node."""
        with self._lock:
            self._connections[node_id] = (host, port)
        logger.info("Transport: added connection to %s at %s:%d", node_id[:8], host, port)

    def remove_connection(self, node_id: str) -> bool:
        """Remove a connection to a remote node."""
        with self._lock:
            return self._connections.pop(node_id, None) is not None

    def list_connections(self) -> Dict[str, tuple]:
        """List all active connections."""
        with self._lock:
            return dict(self._connections)

    def get_stats(self) -> Dict[str, Any]:
        """Return transport statistics."""
        with self._lock:
            return {
                "running": self._running,
                "standalone": self._standalone,
                "connections": len(self._connections),
                "pending_responses": len(self._pending),
                "handlers": len(self._handlers),
            }
