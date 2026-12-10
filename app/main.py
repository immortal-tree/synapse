"""
FastAPI app wiring together parser, summarize, and memory into the
8 endpoints for the Cognee hackathon demo.
"""

import os
import json
import uuid
import shutil
import asyncio
import datetime
from fastapi import FastAPI, UploadFile, File, HTTPException
from pydantic import BaseModel

from app.parser import parse_export
from app.summarize import summarize_thread
from app.memory import remember_thread, recall_query, search_chunks, memify_dataset, forget_thread, forget_all
from app.graph import build_graph_data
from app.config import DATA_DIR

from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Cortex Memory — Cognee Hackathon Demo")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory registry: thread_id -> metadata (title, summary, topic, status,
# created_at, cognee data_id, cached_text). Cognee doesn't expose lookup-by-
# our-own-id, and forget() permanently deletes its own graph/vector data —
# so we keep the original text ourselves to make forgetting reversible via
# restore (re-ingest), and persist this registry to disk so it survives
# server restarts (Railway redeploys, sleep/wake, etc).
THREADS: dict[str, dict] = {}
AUDIT_LOG: list[dict] = []

THREADS_FILE = os.path.join(DATA_DIR, "threads_registry.json")

# Simple ingestion progress flag for /ingest/status polling
INGEST_STATE = {"status": "idle", "processed": 0, "total": 0}


def _persist():
    """Writes THREADS + AUDIT_LOG to disk so state survives restarts."""
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(THREADS_FILE, "w", encoding="utf-8") as f:
        json.dump({"threads": THREADS, "audit_log": AUDIT_LOG}, f, indent=2)


def _load_persisted():
    """Loads THREADS + AUDIT_LOG from disk on startup, if present."""
    if os.path.exists(THREADS_FILE):
        with open(THREADS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            THREADS.update(data.get("threads", {}))
            AUDIT_LOG.extend(data.get("audit_log", []))


def _log_audit(thread_id: str, action: str, reason: str):
    AUDIT_LOG.append({
        "thread_id": thread_id,
        "action": action,
        "reason": reason,
        "timestamp": datetime.datetime.utcnow().isoformat() + "Z",
    })


_load_persisted()


class QueryRequest(BaseModel):
    query: str
    top_k: int = 10


class ForgetRequest(BaseModel):
    thread_id: str


class MemifyRequest(BaseModel):
    node_name: list[str] | None = None


@app.post("/ingest/upload")
async def ingest_upload(file: UploadFile = File(...)):
    """
    Accepts an export file (.zip or .json), parses it, summarizes each
    thread via Groq, and remembers each one in Cognee. Runs synchronously
    for demo simplicity — fine for a handful of threads.
    """
    tmp_path = f"/tmp/{uuid.uuid4()}_{file.filename}"
    with open(tmp_path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    try:
        threads = parse_export(tmp_path)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse export: {e}")
    finally:
        os.remove(tmp_path)

    INGEST_STATE.update({"status": "processing", "processed": 0, "total": len(threads)})

    results = []
    for idx, thread in enumerate(threads):
        if idx > 0:
            # Small delay between processing threads to avoid Groq TPM rate limit burst
            await asyncio.sleep(1.5)

        summary_data = None
        try:
            text_block = thread.as_text_block()
            summary_data = summarize_thread(text_block)
            remember_result = await remember_thread(thread.thread_id, text_block)

            if remember_result.get("status") == "failed":
                print(f"Error processing thread '{thread.thread_id}': Cognee remember failed after retries.")
                _log_audit(thread.thread_id, "remember_failed", "cognee.remember failed during upload")
                summary_data = None
                continue

            THREADS[thread.thread_id] = {
                "thread_id": thread.thread_id,
                "title": thread.title,
                "created_at": thread.created_at,
                "summary": summary_data["summary"],
                "topic": summary_data["topic"],
                "status": summary_data["status"],
                "data_id": remember_result.get("data_id"),
                "cached_text": text_block,  # kept so forget() is reversible via restore
            }
            _log_audit(thread.thread_id, "remembered", "ingested from upload")

            results.append(THREADS[thread.thread_id])
        except Exception as e:
            print(f"Error processing thread '{thread.thread_id}': {e}")
            summary_data = None
        finally:
            INGEST_STATE["processed"] += 1

        # Auto-forget: if this thread supersedes an earlier one (same
        # canonical topic label, currently active), forget that earlier
        # thread automatically rather than waiting for a manual click.
        # Auto-forget: if this thread is superseded, forget every other
        # ACTIVE thread sharing the same topic label. (We tried having
        # the LLM separately name what it supersedes via a second field,
        # but that wasn't reliably populated — matching on the topic
        # label itself, which IS reliably consistent, is simpler and works.)
        if summary_data and summary_data.get("status") == "superseded":
            forgot_something = False
            for other_id, other_data in list(THREADS.items()):
                if (
                    other_id != thread.thread_id
                    and other_data.get("topic") == summary_data["topic"]
                    and other_data.get("status") == "active"
                ):
                    try:
                        forget_result = await forget_thread(other_id)
                        if forget_result.get("status") == "forgotten":
                            THREADS[other_id]["status"] = "forgotten"
                            forgot_something = True
                            _log_audit(
                                other_id,
                                "auto_forgotten",
                                f"superseded by {thread.thread_id} ('{thread.title}')",
                            )
                    except Exception as fe:
                        print(f"Warning: auto-forget failed for '{other_id}': {fe}")

            if forgot_something:
                try:
                    memify_result = await memify_dataset()
                    _log_audit(
                        thread.thread_id,
                        "memified",
                        f"reinforced remaining graph after auto-forget triggered by this thread",
                    )
                except Exception as me:
                    print(f"Warning: memify after auto-forget failed: {me}")

    INGEST_STATE["status"] = "done"
    _persist()
    return {"ingested": len(results), "threads": results}


@app.get("/ingest/status")
async def ingest_status():
    return INGEST_STATE


@app.post("/query")
async def query_memory(req: QueryRequest):
    """Natural language query against memory, routed via Cognee's recall()."""
    results = await recall_query(req.query, top_k=req.top_k)
    return {"query": req.query, "results": results}


@app.post("/search")
async def search_memory(req: QueryRequest):
    """
    Hybrid search returning individually-scored raw matches — mirrors
    the "browse results with relevance scores, then select what to
    contextualize" pattern rather than one synthesized answer.
    """
    results = await search_chunks(req.query, top_k=req.top_k)
    return {"query": req.query, "results": results}


@app.get("/threads/{thread_id}")
async def get_thread(thread_id: str):
    thread = THREADS.get(thread_id)
    if not thread:
        raise HTTPException(status_code=404, detail="Thread not found")
    return thread


@app.post("/memory/memify")
async def run_memify(req: MemifyRequest):
    return await memify_dataset(node_name=req.node_name)


@app.post("/memory/forget")
async def run_forget(req: ForgetRequest):
    """
    Prunes a specific thread from memory — the demo centerpiece.
    Also updates our local registry so /graph reflects the change.
    """
    if req.thread_id not in THREADS:
        raise HTTPException(status_code=404, detail="Thread not found")

    result = await forget_thread(req.thread_id)
    if result.get("status") == "forgotten":
        THREADS[req.thread_id]["status"] = "forgotten"
        _log_audit(req.thread_id, "forgotten", "manual — user-initiated")
        _persist()

    return result


@app.post("/memory/restore/{thread_id}")
async def restore_thread(thread_id: str):
    """
    Reverses a forget() by re-ingesting the originally cached text.
    Note: this is NOT recovering deleted data — Cognee's forget() is
    permanent. We kept the original text ourselves at ingest time, so
    "restore" means re-running remember() from that cached copy, which
    produces a fresh (not identical) graph representation of the same
    content.
    """
    thread = THREADS.get(thread_id)
    if not thread:
        raise HTTPException(status_code=404, detail="Thread not found")
    if thread["status"] not in ("forgotten",):
        raise HTTPException(status_code=400, detail="Thread is not currently forgotten")

    cached_text = thread.get("cached_text")
    if not cached_text:
        raise HTTPException(status_code=400, detail="No cached text available to restore from")

    result = await remember_thread(thread_id, cached_text)
    if result.get("status") == "failed":
        raise HTTPException(status_code=502, detail="Failed to restore thread in Cognee memory")
    thread["status"] = "active"
    thread["data_id"] = result.get("data_id")
    _log_audit(thread_id, "restored", "manual — re-ingested from cached text")
    _persist()

    return {"thread_id": thread_id, "status": "restored", "data_id": result.get("data_id")}


@app.get("/memory/audit")
async def get_audit_log():
    """Returns the full audit trail of remember/forget/restore actions."""
    return {"audit_log": AUDIT_LOG}


@app.post("/memory/reset")
async def reset_memory():
    """Full wipe — useful between demo runs/rehearsals."""
    result = await forget_all()
    THREADS.clear()
    AUDIT_LOG.clear()
    INGEST_STATE.update({"status": "idle", "processed": 0, "total": 0})
    _persist()
    return result


@app.get("/graph")
async def get_graph():
    """Node/edge data for the frontend graph visualization."""
    return build_graph_data(THREADS)


@app.get("/health")
async def health():
    return {"status": "ok", "threads_in_memory": len(THREADS)}