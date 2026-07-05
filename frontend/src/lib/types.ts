/**
 * These types mirror the endpoints described in the backend spec:
 *   POST /ingest/upload, POST /ingest/process, GET /ingest/status
 *   POST /query, GET /threads/{thread_id}
 *   POST /memory/memify, POST /memory/forget
 *   GET /graph
 *   MCP: search -> /query, fetch -> /threads/{id}
 *
 * Every function in lib/api.ts returns exactly these shapes from mock data.
 * When the real backend exists, only lib/api.ts changes — nothing that
 * consumes these types needs to change.
 */

export type ClusterId = string;

export interface ClusterMeta {
  id: ClusterId;
  label: string;
  color: string; // hex, used for both the point cloud and the legend swatch
  description: string;
}

export interface ThreadSummary {
  id: string;
  title: string;
  summary: string;
  tags: string[];
  clusterId: ClusterId;
  source: "chatgpt" | "claude";
  messageCount: number;
  createdAt: string; // ISO date
  weight: number; // 0..1, relates to memify boosting / recall strength
}

export interface ThreadDetail extends ThreadSummary {
  messages: { role: "user" | "assistant"; content: string }[];
}

export interface GraphNode {
  id: string;
  position: [number, number, number];
  clusterId: ClusterId;
}

export interface GraphEdge {
  source: string;
  target: string;
  strength: number; // 0..1, drives edge opacity
}

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: ClusterMeta[];
}

export interface QueryResult {
  thread: ThreadSummary;
  score: number;
  neighborIds: string[];
}

export interface IngestStatus {
  jobId: string;
  state: "queued" | "parsing" | "summarizing" | "tagging" | "done" | "error";
  progress: number; // 0..1
  threadsFound?: number;
}

export interface MemifyResult {
  threadId: string;
  newWeight: number;
}

export interface ForgetResult {
  threadId: string;
  removed: boolean;
  edgesRemoved: number;
}
