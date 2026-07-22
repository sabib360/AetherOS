"""Indexing pipeline — parse, chunk, embed, index."""

from __future__ import annotations

import hashlib
import json
import logging
import os
import uuid
from datetime import datetime
from typing import Any, Optional

from aetheros_knowledge.store import KnowledgeStore
from aetheros_knowledge.models import (
    KnowledgeDocument, DocumentChunk, DocumentStatus,
)
from aetheros_knowledge.indexing.parsers import get_parser
from aetheros_knowledge.indexing.chunkers import chunk_text
from aetheros_knowledge.indexing.embedders import get_embedder
from aetheros_knowledge.indexing.detectors import detect_language, detect_duplicates

logger = logging.getLogger(__name__)


class IndexingPipeline:
    def __init__(self, store: KnowledgeStore,
                 embedder_name: str = "sentence-transformers",
                 chunk_size: int = 512,
                 chunk_overlap: int = 64):
        self.store = store
        self.embedder_name = embedder_name
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self._embedder = None

    @property
    def embedder(self):
        if self._embedder is None:
            self._embedder = get_embedder(self.embedder_name)
        return self._embedder

    def index_document(self, doc: KnowledgeDocument) -> KnowledgeDocument:
        logger.info("Indexing document: %s (%s)", doc.title, doc.id)
        self.store.update_document_status(doc.id, DocumentStatus.INDEXING)

        try:
            parser = get_parser(doc.source_type)
            content = parser(doc.source_path)
        except Exception as e:
            logger.error("Parse error for %s: %s", doc.id, e)
            self.store.update_document_status(doc.id, DocumentStatus.FAILED)
            return doc

        lang = detect_language(content)
        doc.language = lang

        chunks = chunk_text(content, chunk_size=self.chunk_size,
                             chunk_overlap=self.chunk_overlap)
        doc.word_count = len(content.split())
        doc.chunk_count = len(chunks)

        doc_chunks = []
        for i, chunk_text_content in enumerate(chunks):
            cid = str(uuid.uuid4())
            embedding = self.embedder.embed(chunk_text_content)
            token_count = len(chunk_text_content.split())
            dc = DocumentChunk(
                id=cid, document_id=doc.id, content=chunk_text_content,
                chunk_index=i, token_count=token_count,
                embedding=embedding,
                metadata={"language": lang, "chunk_size": len(chunk_text_content)})
            doc_chunks.append(dc)

        self.store.delete_chunks(doc.id)
        self.store.save_chunks(doc_chunks)

        doc.status = DocumentStatus.INDEXED
        doc.indexed_at = datetime.utcnow().isoformat() + "Z"
        doc.updated_at = datetime.utcnow().isoformat() + "Z"
        self.store.save_document(doc)
        self.store.update_collection_stats(doc.collection_id)

        logger.info("Indexed %s: %d chunks", doc.id, len(doc_chunks))
        return doc

    def reindex_document(self, doc: KnowledgeDocument) -> KnowledgeDocument:
        return self.index_document(doc)

    def index_all_pending(self) -> list[KnowledgeDocument]:
        docs = self.store.list_documents(status="pending")
        results = []
        for d in docs:
            try:
                r = self.index_document(d)
                results.append(r)
            except Exception as e:
                logger.error("Index error for %s: %s", d.id, e)
        return results

    def bulk_index(self, doc_ids: list[str]) -> list[KnowledgeDocument]:
        results = []
        for did in doc_ids:
            doc = self.store.get_document(did)
            if doc:
                try:
                    results.append(self.index_document(doc))
                except Exception as e:
                    logger.error("Bulk index error for %s: %s", did, e)
        return results
