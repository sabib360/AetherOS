"""Text chunking strategies."""

from __future__ import annotations

import re
from typing import Optional


def chunk_text(text: str, chunk_size: int = 512,
               chunk_overlap: int = 64,
               strategy: str = "paragraph") -> list[str]:
    if strategy == "paragraph":
        return _chunk_by_paragraph(text, chunk_size, chunk_overlap)
    elif strategy == "sentence":
        return _chunk_by_sentence(text, chunk_size, chunk_overlap)
    elif strategy == "token":
        return _chunk_by_token(text, chunk_size, chunk_overlap)
    elif strategy == "fixed":
        return _chunk_fixed(text, chunk_size, chunk_overlap)
    else:
        return _chunk_by_paragraph(text, chunk_size, chunk_overlap)


def _chunk_by_paragraph(text: str, chunk_size: int,
                         overlap: int) -> list[str]:
    paragraphs = re.split(r'\n\s*\n', text)
    paragraphs = [p.strip() for p in paragraphs if p.strip()]
    chunks = []
    current = []
    current_len = 0
    for p in paragraphs:
        p_len = len(p.split())
        if current_len + p_len <= chunk_size:
            current.append(p)
            current_len += p_len
        else:
            if current:
                chunks.append("\n\n".join(current))
            if overlap > 0 and current:
                overlap_text = current[-min(len(current),
                                            max(1, overlap // 50)):]
                current = list(overlap_text)
                current_len = sum(len(t.split()) for t in current)
            else:
                current = []
                current_len = 0
            if p_len <= chunk_size:
                current.append(p)
                current_len = p_len
            else:
                sub_chunks = _chunk_fixed(p, chunk_size, overlap)
                chunks.extend(sub_chunks)
    if current:
        chunks.append("\n\n".join(current))
    return chunks if chunks else [text]


def _chunk_by_sentence(text: str, chunk_size: int,
                        overlap: int) -> list[str]:
    sentences = re.split(r'(?<=[.!?])\s+', text)
    sentences = [s.strip() for s in sentences if s.strip()]
    chunks = []
    current = []
    current_len = 0
    for s in sentences:
        s_len = len(s.split())
        if current_len + s_len <= chunk_size:
            current.append(s)
            current_len += s_len
        else:
            if current:
                chunks.append(" ".join(current))
            if overlap > 0 and current:
                overlap_sentences = current[-min(len(current),
                                                  max(1, overlap // 20)):]
                current = list(overlap_sentences)
                current_len = sum(len(t.split()) for t in current)
            else:
                current = []
                current_len = 0
            if s_len <= chunk_size:
                current.append(s)
                current_len = s_len
            else:
                chunks.append(s)
    if current:
        chunks.append(" ".join(current))
    return chunks if chunks else [text]


def _chunk_by_token(text: str, chunk_size: int,
                     overlap: int) -> list[str]:
    tokens = text.split()
    chunks = []
    i = 0
    while i < len(tokens):
        end = min(i + chunk_size, len(tokens))
        chunk = " ".join(tokens[i:end])
        chunks.append(chunk)
        i += chunk_size - overlap
        if i >= len(tokens):
            break
    return chunks if chunks else [text]


def _chunk_fixed(text: str, chunk_size: int,
                  overlap: int) -> list[str]:
    words = text.split()
    if not words:
        return [""]
    chunks = []
    start = 0
    while start < len(words):
        end = min(start + chunk_size, len(words))
        chunks.append(" ".join(words[start:end]))
        start += chunk_size - overlap
        if start >= len(words):
            break
    return chunks or [text]


def chunk_by_tokens(text: str, tokens: list[str],
                     chunk_size: int = 512,
                     overlap: int = 64) -> list[tuple[str, int, int]]:
    chunks = []
    start = 0
    while start < len(tokens):
        end = min(start + chunk_size, len(tokens))
        chunk_text = " ".join(tokens[start:end])
        chunks.append((chunk_text, start, end))
        start += chunk_size - overlap
        if start >= len(tokens):
            break
    return chunks
