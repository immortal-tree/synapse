# SYNAPSE

**Semantic Conversation Memory and Self-Pruning Knowledge Graph**

Synapse transforms raw conversational exports into a living, queryable semantic memory space. Rather than accumulating stale context indefinitely, Synapse extracts canonical topics, maps multi-turn threads into a 3D knowledge topology, and autonomously prunes superseded memories when newer decisions invalidate prior plans.

![Synapse Homepage](docs/homepage.png)

---

## Executive Overview

Modern LLM interfaces treat conversations as isolated, append-only logs. Over hundreds of threads, decisions evolve, projects pivot, and prior assumptions become liabilities rather than assets. Synapse addresses this by introducing an explicit **memory lifecycle layer** on top of Cognee's hybrid vector-graph engine:

1. **Ingestion & Topic Canonicalization** — Parses full conversation exports (`.zip` or `.json`), flattens multi-turn dialogue, and uses LLM structured extraction to assign a concise summary, a stable canonical topic label, and a lifecycle state (`active` or `superseded`).
2. **Autonomous Contradiction Pruning** — When a new thread marks a prior direction as `superseded`, Synapse identifies earlier `active` threads sharing the same canonical topic, prunes them from the Cognee memory graph via `forget()`, and reinforces remaining graph relationships via `memify()`.
3. **Reversible State & Auditability** — Every `remember`, `forget`, `auto_forgotten`, `memify`, and `restore` operation is recorded in an append-only audit trail alongside cached thread payloads, allowing pruned threads to be re-ingested on demand.
4. **Spatial & Agentic Retrieval** — Users explore clustered memories inside an interactive 3D WebGL space, run synthesized Q&A or raw chunk searches, or connect external coding/desktop agents directly via a Model Context Protocol (MCP) server.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client & Agent Interfaces"]
        UI["Next.js 16 Frontend (/ and /space)<br/>React 19, Three.js / R3F, Zustand"]
        MCPClient["External MCP Clients<br/>(Claude Code / Claude Desktop)"]
    end

    subgraph Proxy["API Gateway / Rewrite"]
        NextRewrite["Next.js /api/* Rewrite<br/>-> localhost:8000"]
    end

    subgraph Backend["FastAPI Core (app/)"]
        API["FastAPI Server (app/main.py)<br/>REST Endpoints + Thread Registry + Audit Log"]
        MCP["MCP Stdio Server (app/mcp_server.py)<br/>Tools: search, fetch"]
        Parser["Export Parser (app/parser.py)<br/>ZIP / JSON Thread Extraction"]
        Summarizer["Topic & Lifecycle Extractor (app/summarize.py)<br/>Groq Chat Completions + Fallback"]
        GraphProj["Graph Projector (app/graph.py)<br/>Topic Clustering & Status Projection"]
        MemAdapter["Memory Lifecycle Adapter (app/memory.py)<br/>Retry + Rate-Limit Pacing"]
    end

    subgraph Engines["Storage & Inference Engines"]
        Cognee["Cognee 1.2.2<br/>remember / recall / memify / forget"]
        FastEmbed["FastEmbed (Local Embeddings)<br/>BAAI/bge-small-en-v1.5 (384-dim)"]
        Groq["Groq OpenAI-Compatible API<br/>groq/compound"]
        Disk["Local Persistence<br/>data/threads_registry.json"]
    end

    UI --> NextRewrite --> API
    MCPClient -->|stdio| MCP
    MCP --> MemAdapter
    MCP --> API

    API --> Parser
    API --> Summarizer
    API --> GraphProj
    API --> MemAdapter
    API --> Disk

    Summarizer --> Groq
    MemAdapter --> Cognee
    Cognee --> FastEmbed
    Cognee --> Groq
```

### Memory Lifecycle & Auto-Pruning Flow

```
Upload (.zip / .json)
   │
   ▼
parse_export() ──► Flatten multi-turn threads
   │
   ▼  (1.5s pacing per thread to prevent TPM bursts)
summarize_thread() ──► { summary, topic, status: "active" | "superseded" }
   │
   ▼  (up to 3 retries with backoff)
cognee.remember() ──► Persist entities, chunks, and data_id
   │
   ├── status == "active" ──────► Register node as active + log "remembered"
   │
   └── status == "superseded" ──► Match active threads with identical topic
                                     │
                                     ▼
                                  cognee.forget(data_id) ──► Mark "forgotten" + log "auto_forgotten"
                                     │
                                     ▼
                                  cognee.memify() ──► Reweight remaining graph + log "memified"
```

---

## Key Features

### Backend & Memory Engine (`app/`)
- **Export Ingestion Pipeline:** Accepts raw JSON exports or full `.zip` archives (`conversations.json`), parsing arbitrary multi-turn histories into normalized `Thread` blocks (`app/parser.py`).
- **Rate-Limit-Resilient Orchestration:** Enforces inter-thread pacing during batch uploads, retries transient `cognee.remember()` failures with exponential-style backoff, isolates per-thread exceptions, and degrades gracefully to deterministic summaries when LLM inference is unavailable (`app/main.py`, `app/memory.py`, `app/summarize.py`).
- **Autonomous & Manual Memory Pruning:** Supports both LLM-detected supersession auto-forgetting and user-initiated pruning (`POST /memory/forget`), graph reinforcement (`POST /memory/memify`), and full workspace resets (`POST /memory/reset`).
- **Reversible Restoration:** Maintains cached source text per thread in `data/threads_registry.json` so forgotten nodes can be re-ingested into Cognee (`POST /memory/restore/{thread_id}`).
- **Dual Retrieval Modes:**
  - `POST /query`: Synthesized natural-language recall routed across Cognee's semantic and graph indices.
  - `POST /search`: Hybrid chunk-level search (`SearchType.CHUNKS`) returning ranked raw matches for inspection.
- **MCP Integration (`app/mcp_server.py`):** Exposes a stdio MCP server (`cortex-memory`) with `search` and `fetch` tools, allowing external AI agents to query memory and retrieve compact thread summaries without polluting their context window with raw transcripts.

### Frontend & 3D Visualization (`frontend/`)
- **Interactive Landing Surface (`/`):** Full-viewport landing interface (`MeshLoupeHero`) with optical canvas interaction and fallback gradient rendering.
- **3D Memory Topology (`/space`):** Real-time WebGL graph rendered with React Three Fiber (`GraphCanvas`, `MemoryPoints`, `GraphEdges`) featuring topic-based clustering, visual dimming for forgotten/superseded nodes, smooth camera targeting (`CameraRig`), post-processing bloom (`EffectComposer` + `Bloom`), and a `WebGLErrorBoundary` fallback.
- **Operational Workspace Tabs:**
  - **Graph:** Spatial cluster exploration with an interactive `ClusterLegend` and slide-over `ThreadPanel` for inspecting summaries, transcripts, and performing per-thread forget/restore actions.
  - **Search:** Natural-language synthesis and chunk inspection via `SearchAskPanel`.
  - **Memory:** Batch lifecycle controls (`memify`, `forget`, `restore`, `reset`) via `MemoryActionsPanel`.
  - **Audit:** Chronological trace of all memory state transitions via `AuditLogPanel`.
  - **Upload Modal:** Drag-and-drop export uploader with live progress polling against `GET /ingest/status`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend Framework** | Python 3.13+, FastAPI (`>=0.139.0`), Uvicorn (`>=0.50.0`), Pydantic, `python-multipart` |
| **Semantic Memory & Graph** | Cognee (`>=1.2.2`), FastEmbed (`>=0.8.0`, `BAAI/bge-small-en-v1.5`, 384 dimensions) |
| **LLM Inference** | Groq SDK (`>=1.5.0`), OpenAI-compatible Groq endpoint (`groq/compound`, `openai/groq/compound`) |
| **Agent Protocol** | Model Context Protocol (`mcp.server.stdio`, tools: `search`, `fetch`) |
| **Frontend Core** | Next.js `16.2.10` (App Router), React `19.2.4`, TypeScript `5`, Tailwind CSS `v4`, Zustand `5.0.14` |
| **3D Graphics & Shaders** | Three.js `0.185.1`, `@react-three/fiber` `9.6.1`, `@react-three/drei` `10.7.7`, `@react-three/postprocessing` `3.0.4`, `postprocessing`, `simplex-noise` |
| **Tooling & Package Mgmt** | `uv` (Python), npm / ESLint `9` (Frontend) |

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/ingest/upload` | Upload `.zip` or `.json` export, summarize threads, ingest into Cognee, and auto-prune superseded topics |
| `GET` | `/ingest/status` | Poll current batch ingestion status (`idle`, `processing`, `done`) and processed count |
| `POST` | `/query` | Run natural-language synthesized recall against Cognee (`top_k` configurable) |
| `POST` | `/search` | Execute raw hybrid chunk search (`SearchType.CHUNKS`) |
| `GET` | `/graph` | Return topic-clustered nodes and edges projected from the thread registry |
| `GET` | `/threads/{thread_id}` | Fetch detailed metadata and cached text for a specific thread |
| `POST` | `/memory/memify` | Trigger Cognee graph enrichment and relationship reweighting |
| `POST` | `/memory/forget` | Prune a specific thread from Cognee memory by `thread_id` |
| `POST` | `/memory/restore/{thread_id}` | Re-ingest a previously forgotten thread from cached text |
| `GET` | `/memory/audit` | Retrieve the full memory lifecycle audit log |
| `POST` | `/memory/reset` | Wipe the Cognee dataset, thread registry, and audit log |
| `GET` | `/health` | Health check returning service status and active thread count |

---

## Repository Structure

```text
synapse/
├── app/
│   ├── config.py           # Environment configuration (Groq, Cognee, FastEmbed, paths)
│   ├── graph.py            # Presentation-layer topic clustering and node/edge builder
│   ├── main.py             # FastAPI service, ingestion loop, auto-forget, persistence
│   ├── mcp_server.py       # Stdio MCP server exposing `search` and `fetch`
│   ├── memory.py           # Cognee 1.2.2 lifecycle wrapper (remember/recall/memify/forget)
│   ├── parser.py           # Claude-style .zip/.json export parser
│   └── summarize.py        # Groq structured summarizer with deterministic fallback
├── data/                   # Synthetic exports and persisted threads_registry.json
├── docs/
│   └── homepage.png        # Landing page visual asset
├── frontend/
│   ├── next.config.ts      # /api/* rewrite proxy to http://localhost:8000
│   ├── package.json        # Next.js 16 + React 19 + R3F dependencies
│   └── src/
│       ├── app/            # App Router pages (/ and /space)
│       ├── components/     # 3D GraphCanvas, landing MeshLoupeHero, and space UI panels
│       └── lib/            # API client, Zustand store, TypeScript types, mock data
├── pyproject.toml          # Python dependencies and project metadata
└── uv.lock                 # Locked Python environment
```

---

## Local Development Setup

### Prerequisites
- Python `>=3.13` and [`uv`](https://docs.astral.sh/uv/)
- Node.js `>=20` and `npm`
- A Groq API key (`GROQ_API_KEY`)

### 1. Environment Configuration

Create a `.env` file in the repository root:

```ini
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=groq/compound

LLM_PROVIDER=custom
LLM_MODEL=openai/groq/compound
LLM_ENDPOINT=https://api.groq.com/openai/v1

EMBEDDING_PROVIDER=fastembed
EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
EMBEDDING_DIMENSIONS=384

DATA_DIR=./data
```

### 2. Start the Backend API

```bash
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. Requests to `/api/*` automatically proxy to `http://localhost:8000` via `frontend/next.config.ts` (configurable via `NEXT_PUBLIC_API_BASE_URL`).

### 4. Run the MCP Server (Optional)

To expose remembered threads to an MCP-compatible client over stdio:

```bash
uv run python -m app.mcp_server
```

