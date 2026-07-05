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

export interface ThreadRecord {
  thread_id: string;
  title: string;
  created_at: string;
  summary: string;
  topic: string;
  status: "active" | "forgotten" | "superseded";
  data_id: string | null;
  cached_text?: string;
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
  label?: string;
  topic?: string;
  status?: "active" | "forgotten" | "superseded";
  summary?: string;
  created_at?: string;
  dimmed?: boolean;
}

export interface GraphEdge {
  source: string;
  target: string;
  strength: number; // 0..1, drives edge opacity
  relation?: string;
  topic?: string;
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
  status: "idle" | "processing" | "done";
  processed: number;
  total: number;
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

export interface AuditLogEntry {
  thread_id: string;
  action: "remembered" | "forgotten" | "auto_forgotten" | "restored" | "memified";
  reason: string;
  timestamp: string;
}

