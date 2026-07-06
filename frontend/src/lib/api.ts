import type {
  GraphResponse,
  ThreadDetail,
  IngestStatus,
  MemifyResult,
  ForgetResult,
  AuditLogEntry,
  ThreadRecord,
  ClusterMeta,
  GraphNode,
  GraphEdge,
} from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api";

// Deterministic PRNG so node layout is stable across server/client renders
function hashToUnit(str: string, salt: number): number {
  let h = salt;
  for (let i = 0; i < str.length; i++) h = (Math.imul(h ^ str.charCodeAt(i), 2654435761) >>> 0);
  return (h >>> 0) / 4294967295;
}

// Client-side helper to reconstruct chat messages from flattened text
function parseCachedText(cachedText?: string): { role: "user" | "assistant"; content: string }[] {
  if (!cachedText) return [];
  const lines = cachedText.split("\n");
  const messages: { role: "user" | "assistant"; content: string }[] = [];
  
  let currentRole: "user" | "assistant" | null = null;
  let currentContent: string[] = [];

  for (const line of lines) {
    if (line.startsWith("User: ")) {
      if (currentRole && currentContent.length > 0) {
        messages.push({ role: currentRole, content: currentContent.join("\n").trim() });
      }
      currentRole = "user";
      currentContent = [line.slice(6)];
    } else if (line.startsWith("Assistant: ")) {
      if (currentRole && currentContent.length > 0) {
        messages.push({ role: currentRole, content: currentContent.join("\n").trim() });
      }
      currentRole = "assistant";
      currentContent = [line.slice(11)];
    } else if (currentRole !== null) {
      currentContent.push(line);
    }
  }
  if (currentRole && currentContent.length > 0) {
    messages.push({ role: currentRole, content: currentContent.join("\n").trim() });
  }
  return messages;
}

const TOPIC_COLORS = [
  "#4DD8FF",
  "#B48CFF",
  "#8CFFB4",
  "#FFC24D",
  "#FF6B9D",
  "#FF7A59",
  "#A5F3FC",
  "#F472B6",
  "#FB7185",
  "#7DA1BF"
];

interface RawBackendNode {
  id: string;
  label?: string;
  topic?: string;
  status?: "active" | "forgotten" | "superseded";
  summary?: string;
  created_at?: string;
  dimmed?: boolean;
}

interface RawBackendEdge {
  source: string;
  target: string;
  relation?: string;
  topic?: string;
}

// GET /graph
export async function getGraph(): Promise<GraphResponse> {
  const res = await fetch(`${BASE_URL}/graph`);
  if (!res.ok) {
    throw new Error(`Failed to fetch graph data: ${res.statusText}`);
  }
  const data = await res.json();
  const rawNodes = (data.nodes || []) as RawBackendNode[];
  const rawEdges = (data.edges || []) as RawBackendEdge[];

  // Group by topic to extract unique topics for clusters
  const uniqueTopics = Array.from(new Set(rawNodes.map((n) => n.topic || "General")));
  const clusters: ClusterMeta[] = uniqueTopics.map((topic, index) => {
    const color = TOPIC_COLORS[index % TOPIC_COLORS.length];
    return {
      id: topic,
      label: topic,
      color,
      description: `Threads related to ${topic}`,
    };
  });

  const clusterCenters: Record<string, [number, number, number]> = {};
  uniqueTopics.forEach((topic, i) => {
    const golden = Math.PI * (3 - Math.sqrt(5));
    const y = uniqueTopics.length > 1 ? 1 - (i / (uniqueTopics.length - 1)) * 2 : 0;
    const radiusAtY = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const R = 13;
    clusterCenters[topic] = [
      Math.cos(theta) * radiusAtY * R,
      y * R * 0.7,
      Math.sin(theta) * radiusAtY * R,
    ];
  });

  const nodes: GraphNode[] = rawNodes.map((n) => {
    const topic = n.topic || "General";
    const center = clusterCenters[topic] || [0, 0, 0];
    const seed1 = hashToUnit(n.id, 1);
    const seed2 = hashToUnit(n.id, 2);
    const seed3 = hashToUnit(n.id, 3);
    const jitter = (s: number) => (s - 0.5) * 6.5;

    return {
      id: n.id,
      label: n.label,
      topic,
      status: n.status || "active",
      summary: n.summary || "",
      created_at: n.created_at || "",
      dimmed: n.dimmed ?? false,
      position: [
        center[0] + jitter(seed1),
        center[1] + jitter(seed2),
        center[2] + jitter(seed3),
      ] as [number, number, number],
      clusterId: topic,
    };
  });

  const edges: GraphEdge[] = rawEdges.map((e) => ({
    source: e.source,
    target: e.target,
    strength: e.relation === "same_topic" ? 0.75 : 0.45,
    relation: e.relation,
    topic: e.topic,
  }));

  return { nodes, edges, clusters };
}

// POST /query
export async function query(searchText: string, topK = 10): Promise<{ query: string; results: unknown }> {
  const res = await fetch(`${BASE_URL}/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: searchText, top_k: topK }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || `Failed to query memory: ${res.statusText}`);
  }
  return res.json();
}

// POST /search
export async function searchChunks(queryStr: string, topK = 10): Promise<{ query: string; results: unknown }> {
  const res = await fetch(`${BASE_URL}/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: queryStr, top_k: topK }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || `Failed to search chunks: ${res.statusText}`);
  }
  return res.json();
}

// GET /threads/{thread_id}
export async function getThread(threadId: string): Promise<ThreadDetail | null> {
  const res = await fetch(`${BASE_URL}/threads/${threadId}`);
  if (!res.ok) return null;
  const data = await res.json();
  const messages = parseCachedText(data.cached_text);
  return {
    id: data.thread_id,
    title: data.title,
    summary: data.summary || "",
    tags: data.topic ? [data.topic] : [],
    clusterId: data.topic || "General",
    source: "claude",
    messageCount: messages.length,
    createdAt: data.created_at || new Date().toISOString(),
    weight: 1.0,
    messages,
  };
}

// POST /memory/memify
export async function memify(threadId: string): Promise<MemifyResult> {
  const res = await fetch(`${BASE_URL}/memory/memify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ node_name: [threadId] }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || `Failed to memify: ${res.statusText}`);
  }
  return { threadId, newWeight: 1.0 };
}

// POST /memory/forget
export async function forget(threadId: string): Promise<ForgetResult> {
  const res = await fetch(`${BASE_URL}/memory/forget`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ thread_id: threadId }),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || `Failed to forget: ${res.statusText}`);
  }
  return { threadId, removed: true, edgesRemoved: 0 };
}

// POST /memory/restore/{thread_id}
export async function restoreThread(threadId: string): Promise<unknown> {
  const res = await fetch(`${BASE_URL}/memory/restore/${threadId}`, {
    method: "POST",
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || `Failed to restore thread: ${res.statusText}`);
  }
  return res.json();
}

// GET /memory/audit
export async function listAuditLog(): Promise<{ audit_log: AuditLogEntry[] }> {
  const res = await fetch(`${BASE_URL}/memory/audit`);
  if (!res.ok) {
    throw new Error(`Failed to fetch audit log: ${res.statusText}`);
  }
  return res.json();
}

// GET /ingest/status
export async function getIngestStatus(): Promise<IngestStatus> {
  const res = await fetch(`${BASE_URL}/ingest/status`);
  if (!res.ok) {
    throw new Error(`Failed to fetch ingest status: ${res.statusText}`);
  }
  return res.json();
}

// POST /ingest/upload
export async function uploadIngestFile(file: File): Promise<{ ingested: number; threads: ThreadRecord[] }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${BASE_URL}/ingest/upload`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || `Failed to upload file: ${res.statusText}`);
  }
  return res.json();
}

// POST /memory/reset
export async function resetMemory(): Promise<unknown> {
  const res = await fetch(`${BASE_URL}/memory/reset`, {
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(`Failed to reset memory: ${res.statusText}`);
  }
  return res.json();
}
