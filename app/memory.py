"""
Thin wrapper around Cognee's memory lifecycle API (verified against the
actual installed cognee==1.2.2 API surface, not assumed from docs).

Cognee 1.2.2 ships remember/recall/forget/improve/memify as top-level
functions that map directly onto the hackathon's lifecycle terminology.
"""

import os
import cognee

from app.config import (
    COGNEE_LLM_API_KEY,
    COGNEE_LLM_PROVIDER,
    COGNEE_LLM_MODEL,
    COGNEE_LLM_ENDPOINT,
    COGNEE_EMBEDDING_PROVIDER,
    COGNEE_EMBEDDING_MODEL,
    COGNEE_EMBEDDING_DIMENSIONS,
)

os.environ.setdefault("LLM_API_KEY", COGNEE_LLM_API_KEY)
os.environ.setdefault("LLM_PROVIDER", COGNEE_LLM_PROVIDER)
os.environ.setdefault("LLM_MODEL", COGNEE_LLM_MODEL)
os.environ.setdefault("LLM_ENDPOINT", COGNEE_LLM_ENDPOINT)
os.environ.setdefault("EMBEDDING_PROVIDER", COGNEE_EMBEDDING_PROVIDER)
os.environ.setdefault("EMBEDDING_MODEL", COGNEE_EMBEDDING_MODEL)
os.environ.setdefault("EMBEDDING_DIMENSIONS", str(COGNEE_EMBEDDING_DIMENSIONS))

DATASET_NAME = "chat_memory"

# Tracks thread_id -> cognee data_id so we can call forget(data_id=...)
# on a specific thread later. Cognee's remember() ingests text but the
# hackathon demo needs per-thread deletion, so we keep this mapping
# ourselves rather than re-deriving it from Cognee each time.
_thread_data_ids: dict[str, str] = {}


async def remember_thread(thread_id: str, text_block: str):
    """
    Ingests a single thread's flattened text into permanent memory.
    Runs add() + cognify() under the hood to build graph structure.
    Retries up to 3 times on rate limit or transient error with exponential backoff.

    RememberResult.items[0]["id"] holds the actual data_id forget() needs —
    populated on both of Cognee's internal result-population code paths,
    unlike content_hash which is only set on one of them.
    """
    import asyncio

    max_retries = 3
    result = None
    for attempt in range(max_retries):
        try:
            result = await cognee.remember(text_block, dataset_name=DATASET_NAME)
            break
        except Exception as e:
            print(f"Warning: cognee.remember attempt {attempt+1}/{max_retries} failed for thread '{thread_id}': {e}")
            if attempt < max_retries - 1:
                await asyncio.sleep(4 * (attempt + 1))
            else:
                print(f"Error: All retries failed for thread '{thread_id}'. Returning fallback record.")
                return {"thread_id": thread_id, "status": "failed", "data_id": None}

    data_id = None
    if result and getattr(result, "items", None) and result.items[0].get("id"):
        data_id = result.items[0]["id"]
        _thread_data_ids[thread_id] = data_id

    return {"thread_id": thread_id, "status": "remembered", "data_id": data_id}


async def recall_query(query: str, top_k: int = 10):
    """
    Runs a natural language query against the memory graph, returning
    ONE synthesized answer (Cognee auto-routes between semantic
    similarity and graph traversal, then writes a natural-language
    response). Used by the main /query endpoint for a direct answer.
    """
    results = await cognee.recall(query, datasets=[DATASET_NAME], top_k=top_k)
    return results


async def search_chunks(query: str, top_k: int = 10):
    """
    Hybrid search returning raw matching chunks (no LLM synthesis) via
    Cognee's own recall() API with query_type=CHUNKS. Mirrors the
    reference demo's "browse results, then select what to contextualize"
    pattern.

    Note: recall()'s response wrapper doesn't surface a numeric score
    field (confirmed via testing — score=None regardless of search_type).
    We keep using recall() anyway rather than reaching into Cognee's
    internal vector engine directly, since the whole point of this
    project is genuinely using Cognee's own API surface, not working
    around it. Results are still returned in relevance order.
    """
    from cognee.modules.search.types import SearchType

    results = await cognee.recall(
        query,
        query_type=SearchType.CHUNKS,
        datasets=[DATASET_NAME],
        top_k=top_k,
    )
    return results


async def memify_dataset(node_name: list[str] | None = None):
    """
    Runs enrichment on the existing graph — reweights and links nodes
    based on relationships already present. Call after ingesting a new
    thread that may overlap with existing memory (e.g. same topic).
    """
    result = await cognee.memify(dataset=DATASET_NAME, node_name=node_name)
    return {"status": "memified", "dataset": DATASET_NAME, "result": str(result)}


async def forget_thread(thread_id: str):
    """
    Prunes a specific thread from memory by its Cognee data_id.
    This is the demo centerpiece: memory that knows when to forget
    a superseded fact, not memory that accumulates forever.
    """
    import uuid

    data_id = _thread_data_ids.get(thread_id)
    if not data_id:
        return {"thread_id": thread_id, "status": "error", "reason": "no data_id on record for this thread"}

    # cognee.forget() expects a real UUID object (it calls .hex internally
    # via SQLAlchemy's UUID column type) — passing a plain string fails.
    result = await cognee.forget(data_id=uuid.UUID(data_id), dataset=DATASET_NAME)
    _thread_data_ids.pop(thread_id, None)
    return {"thread_id": thread_id, "status": "forgotten", "result": str(result)}


async def forget_all():
    """Full reset — wipes the entire dataset. Useful for demo re-runs."""
    result = await cognee.forget(dataset=DATASET_NAME, everything=True)
    _thread_data_ids.clear()
    return {"status": "forgotten_all", "result": str(result)}