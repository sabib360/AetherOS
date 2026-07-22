"""RAG Studio — build retrieval pipelines, choose models, evaluate."""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime
from typing import Any, Optional

from aetheros_knowledge.store import KnowledgeStore
from aetheros_knowledge.models import RAGPipeline
from aetheros_knowledge.search.engine import SearchEngine
from aetheros_knowledge.vectordb import get_vectordb, VectorDB
from aetheros_knowledge.indexing.embedders import get_embedder, BaseEmbedder
from aetheros_knowledge.indexing.chunkers import chunk_text
from aetheros_knowledge.indexing.pipeline import IndexingPipeline

logger = logging.getLogger(__name__)

EMBEDDER_OPTIONS = ["openai", "cohere", "jina", "voyage", "ollama",
                     "sentence-transformers", "local"]
VECTOR_STORE_OPTIONS = ["chroma", "faiss", "qdrant", "milvus", "sqlite"]
RANKING_OPTIONS = ["cosine", "dot_product", "euclidean", "bm25"]
CHUNK_SIZES = [128, 256, 384, 512, 768, 1024]
CHUNK_OVERLAPS = [0, 16, 32, 64, 128]


class RAGStudio:
    def __init__(self, store: KnowledgeStore):
        self.store = store

    def create_pipeline(self, name: str, description: str = "",
                         embedder: str = "sentence-transformers",
                         vector_store: str = "sqlite",
                         chunk_size: int = 512,
                         chunk_overlap: int = 64,
                         ranking: str = "cosine",
                         reranking: bool = False,
                         hybrid_search: bool = True,
                         top_k: int = 5) -> RAGPipeline:
        p = RAGPipeline(
            id=str(uuid.uuid4()), name=name, description=description,
            embedder=embedder, vector_store=vector_store,
            chunk_size=chunk_size, chunk_overlap=chunk_overlap,
            ranking=ranking, reranking=reranking,
            hybrid_search=hybrid_search, top_k=top_k)
        self.store.save_pipeline(p)
        logger.info("Created RAG pipeline: %s (%s)", name, p.id)
        return p

    def get_pipeline(self, pid: str) -> Optional[RAGPipeline]:
        pipelines = self.store.list_pipelines()
        for p in pipelines:
            if p.id == pid:
                return p
        return None

    def list_pipelines(self) -> list[RAGPipeline]:
        return self.store.list_pipelines()

    def delete_pipeline(self, pid: str):
        self.store.delete_pipeline(pid)

    def build_search_engine(self, pipeline: RAGPipeline) -> SearchEngine:
        embedder = get_embedder(pipeline.embedder)
        vdb = get_vectordb(pipeline.vector_store)
        return SearchEngine(self.store, vdb, embedder)

    def build_index_pipeline(self, pipeline: RAGPipeline) -> IndexingPipeline:
        return IndexingPipeline(
            self.store, pipeline.embedder,
            pipeline.chunk_size, pipeline.chunk_overlap)

    def retrieve(self, pipeline: RAGPipeline, query: str,
                  top_k: int = None) -> list[dict]:
        engine = self.build_search_engine(pipeline)
        k = top_k or pipeline.top_k
        if pipeline.hybrid_search:
            return engine.hybrid_search(query, k)
        else:
            results = engine.semantic_search(query, k)
            return [{"id": r.id, "content": r.content,
                      "score": r.score, "metadata": r.metadata}
                    for r in results]

    def evaluate(self, pipeline: RAGPipeline,
                  test_queries: list[tuple[str, str]]) -> dict:
        engine = self.build_search_engine(pipeline)
        total = len(test_queries)
        hits = 0
        reciprocal_ranks = []
        for query, expected_doc_id in test_queries:
            results = engine.hybrid_search(query, pipeline.top_k)
            for i, r in enumerate(results):
                if r["id"].startswith(expected_doc_id) or \
                   r.get("metadata", {}).get("document_id") == expected_doc_id:
                    hits += 1
                    reciprocal_ranks.append(1.0 / (i + 1))
                    break
            else:
                reciprocal_ranks.append(0.0)
        return {
            "total_queries": total,
            "hits": hits,
            "hit_rate": round(hits / max(total, 1), 4),
            "mrr": round(sum(reciprocal_ranks) / max(total, 1), 4),
            "pipeline": pipeline.name,
            "config": {
                "embedder": pipeline.embedder,
                "vector_store": pipeline.vector_store,
                "chunk_size": pipeline.chunk_size,
                "hybrid": pipeline.hybrid_search,
            },
        }

    def get_embedder_info(self) -> list[dict]:
        return [{"name": name, "available": True}
                for name in EMBEDDER_OPTIONS]

    def get_vector_store_info(self) -> list[dict]:
        from aetheros_knowledge.vectordb import VECTORDB_MAP
        return [{"name": name, "available": name in VECTORDB_MAP}
                for name in VECTOR_STORE_OPTIONS]

    def get_defaults(self) -> dict:
        return {
            "embedder": "sentence-transformers",
            "vector_store": "sqlite",
            "chunk_size": 512,
            "chunk_overlap": 64,
            "ranking": "cosine",
            "reranking": False,
            "hybrid_search": True,
            "top_k": 5,
            "embedder_options": EMBEDDER_OPTIONS,
            "vector_store_options": VECTOR_STORE_OPTIONS,
            "chunk_sizes": CHUNK_SIZES,
            "chunk_overlaps": CHUNK_OVERLAPS,
        }
