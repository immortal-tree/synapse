import {
  CLUSTERS,
  THREADS,
  GRAPH_NODES,
  GRAPH_EDGES,
  getThreadDetail,
} from "./mock-data";
import type {
  GraphResponse,
  QueryResult,
  ThreadDetail,
  IngestStatus,
  MemifyResult,
  ForgetResult,
} from "./types";

/**
 * BACKEND INTEGRATION POINT
 * -------------------------
 * Everything in this file is a drop-in replacement target. Each function's
 * name and return type matches an endpoint from the backend spec. Nothing
 * outside lib/api.ts should know or care whether the data is mocked.
 *
 * To wire up the real backend later:
 *   1. Set NEXT_PUBLIC_API_BASE_URL in .env.local
 *   2. Replace the body of each function below with a `fetch(...)` call
 *      against `${BASE_URL}<path>` shown in each comment
 *   3. Leave every call site untouched
 */
const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
const MOCK_LATENCY_MS = 260;

function delay<T>(value: T, ms = MOCK_LATENCY_MS): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

// GET /graph
export async function getGraph(): Promise<GraphResponse> {
  if (BASE_URL) {
    // return fetch(`${BASE_URL}/graph`).then((r) => r.json());
  }
  return delay({ nodes: GRAPH_NODES, edges: GRAPH_EDGES, clusters: CLUSTERS });
}

// POST /query  (recall(): hybrid retrieval + graph neighbors)
export async function query(searchText: string): Promise<QueryResult[]> {
  if (BASE_URL) {
    // return fetch(`${BASE_URL}/query`, {
    //   method: "POST",
    //   body: JSON.stringify({ q: searchText }),
    // }).then((r) => r.json());
  }
  const q = searchText.trim().toLowerCase();
  if (!q) return delay([]);

  const edgesByNode = new Map<string, string[]>();
  for (const e of GRAPH_EDGES) {
    edgesByNode.set(e.source, [...(edgesByNode.get(e.source) ?? []), e.target]);
    edgesByNode.set(e.target, [...(edgesByNode.get(e.target) ?? []), e.source]);
  }

  const results = THREADS.map((thread) => {
    const haystack = `${thread.title} ${thread.summary} ${thread.tags.join(" ")}`.toLowerCase();
    let score = 0;
    if (haystack.includes(q)) score += 1;
    q.split(/\s+/).forEach((token) => {
      if (token.length > 2 && haystack.includes(token)) score += 0.3;
    });
    return { thread, score, neighborIds: edgesByNode.get(thread.id) ?? [] };
  })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);

  return delay(results);
}

// GET /threads/{thread_id}
export async function getThread(threadId: string): Promise<ThreadDetail | null> {
  if (BASE_URL) {
    // return fetch(`${BASE_URL}/threads/${threadId}`).then((r) => r.json());
  }
  return delay(getThreadDetail(threadId));
}

// POST /memory/memify  (reweight on overlap)
export async function memify(threadId: string): Promise<MemifyResult> {
  if (BASE_URL) {
    // return fetch(`${BASE_URL}/memory/memify`, {
    //   method: "POST",
    //   body: JSON.stringify({ threadId }),
    // }).then((r) => r.json());
  }
  const thread = THREADS.find((t) => t.id === threadId);
  const newWeight = Math.min(1, (thread?.weight ?? 0.5) + 0.1);
  if (thread) thread.weight = newWeight;
  return delay({ threadId, newWeight });
}

// POST /memory/forget  (prune a thread, return confirmation)
export async function forget(threadId: string): Promise<ForgetResult> {
  if (BASE_URL) {
    // return fetch(`${BASE_URL}/memory/forget`, {
    //   method: "POST",
    //   body: JSON.stringify({ threadId }),
    // }).then((r) => r.json());
  }
  const edgesRemoved = GRAPH_EDGES.filter(
    (e) => e.source === threadId || e.target === threadId
  ).length;
  return delay({ threadId, removed: true, edgesRemoved });
}

// POST /ingest/upload -> POST /ingest/process -> GET /ingest/status (polled)
// Modeled here as one async generator-ish helper: onProgress fires as the
// mock pipeline "moves" through parsing -> summarizing -> tagging -> done.
export async function runIngestPipeline(
  file: File,
  onProgress: (status: IngestStatus) => void
): Promise<IngestStatus> {
  if (BASE_URL) {
    // const form = new FormData();
    // form.append("file", file);
    // const { jobId } = await fetch(`${BASE_URL}/ingest/upload`, {
    //   method: "POST",
    //   body: form,
    // }).then((r) => r.json());
    // await fetch(`${BASE_URL}/ingest/process`, {
    //   method: "POST",
    //   body: JSON.stringify({ jobId }),
    // });
    // let status: IngestStatus;
    // do {
    //   status = await fetch(`${BASE_URL}/ingest/status?jobId=${jobId}`).then((r) => r.json());
    //   onProgress(status);
    //   await new Promise((r) => setTimeout(r, 800));
    // } while (status.state !== "done" && status.state !== "error");
    // return status;
  }

  const jobId = `job_${Math.random().toString(36).slice(2, 9)}`;
  const stages: IngestStatus["state"][] = ["queued", "parsing", "summarizing", "tagging", "done"];
  let status: IngestStatus = { jobId, state: "queued", progress: 0 };
  for (let i = 0; i < stages.length; i++) {
    status = {
      jobId,
      state: stages[i],
      progress: (i + 1) / stages.length,
      threadsFound: stages[i] === "done" ? Math.max(3, Math.round(file.size / 4000)) : undefined,
    };
    onProgress(status);
    await new Promise((r) => setTimeout(r, 500));
  }
  return status;
}
