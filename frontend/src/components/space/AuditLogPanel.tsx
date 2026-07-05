"use client";

import { useEffect, useState, useMemo } from "react";
import * as api from "@/lib/api";
import type { GraphResponse, AuditLogEntry } from "@/lib/types";

interface AuditLogPanelProps {
  graph: GraphResponse | null;
}

export default function AuditLogPanel({ graph }: AuditLogPanelProps) {
  const [log, setLog] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Map thread IDs to titles for readable event log labels
  const threadTitles = useMemo(() => {
    const map = new Map<string, string>();
    if (graph && graph.nodes) {
      graph.nodes.forEach((n) => {
        if (n.label) map.set(n.id, n.label);
      });
    }
    return map;
  }, [graph]);

  const loadAuditLog = () => {
    api.listAuditLog()
      .then((response) => {
        // Sort by timestamp descending
        const sorted = (response.audit_log || []).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        setLog(sorted);
        setLoading(false);
        setError(null);
      })
      .catch((err: unknown) => {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to load audit trail logs from backend.");
        setLoading(false);
      });
  };

  useEffect(() => {
    loadAuditLog();
  }, []);

  const handleRefreshClick = () => {
    setLoading(true);
    setError(null);
    loadAuditLog();
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case "remembered":
        return "border-emerald-500/20 bg-emerald-500/10 text-emerald-400";
      case "forgotten":
        return "border-rose-500/20 bg-rose-500/10 text-rose-400";
      case "auto_forgotten":
        return "border-amber-500/20 bg-amber-500/10 text-amber-400";
      case "restored":
        return "border-sky-500/20 bg-sky-500/10 text-sky-400";
      case "memified":
        return "border-violet-500/20 bg-violet-500/10 text-violet-400";
      default:
        return "border-strata-line/40 bg-strata-base/40 text-strata-text-dim";
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case "remembered":
        return "REMEMBERED";
      case "forgotten":
        return "FORGOTTEN";
      case "auto_forgotten":
        return "AUTO FORGOTTEN";
      case "restored":
        return "RESTORED";
      case "memified":
        return "MEMIFIED";
      default:
        return action.toUpperCase();
    }
  };

  const resolveThreadName = (threadId: string) => {
    return threadTitles.get(threadId) || threadId;
  };

  return (
    <div className="w-full max-w-4xl p-6 glass-panel h-fit animate-float-in">
      <div className="flex items-center justify-between border-b border-strata-line/40 pb-4 mb-6">
        <div>
          <h2 className="font-display text-lg text-strata-text uppercase tracking-wide">
            Memory Audit Trail
          </h2>
          <p className="text-xs text-strata-text-dim mt-0.5">
            Chronological registry of all semantic memory mutations
          </p>
        </div>
        
        <button
          onClick={handleRefreshClick}
          disabled={loading}
          className="glass-pill px-4 py-1.5 font-mono text-[9px] uppercase tracking-wider text-strata-text border-transparent hover:border-[#bfe9ff]/20 disabled:opacity-40 transition-all duration-200 cursor-pointer"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-strata-line/40 border-t-strata-ember" />
          <p className="font-mono text-[10px] uppercase tracking-wider text-strata-text-dim animate-pulse">
            Fetching audit trail from server…
          </p>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-strata-ember/20 bg-strata-ember/10 p-4 text-xs text-strata-ember font-mono">
          <span className="font-bold">Error:</span> {error}
        </div>
      ) : log.length === 0 ? (
        <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-strata-line/30 text-sm text-strata-text-dim font-mono">
          No audit logs recorded yet. Ingest some threads to begin.
        </div>
      ) : (
        <div className="space-y-3">
          {log.map((entry, idx) => {
            const resolvedTitle = resolveThreadName(entry.thread_id);
            return (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 p-4 rounded-xl border border-[#bfe9ff]/12 bg-[rgba(10,14,26,0.4)] hover:bg-[rgba(191,233,255,0.04)] hover:border-[#bfe9ff]/20 transition-all duration-200 shadow-md"
              >
                <div className="flex items-start gap-3">
                  {/* Action Badge */}
                  <span
                    className={`mt-0.5 rounded border px-2 py-0.5 font-mono text-[8px] font-semibold tracking-wider whitespace-nowrap ${getActionBadge(
                      entry.action
                    )}`}
                  >
                    {getActionLabel(entry.action)}
                  </span>
                  
                  {/* Event Details */}
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-strata-text">
                      {entry.action === "memified" ? (
                        <span>Memory graph reinforced</span>
                      ) : (
                        <span>
                          Thread <code className="font-mono text-xs text-strata-glow">&quot;{resolvedTitle}&quot;</code>{" "}
                          {entry.action === "remembered"
                            ? "ingested into graph"
                            : entry.action === "forgotten"
                            ? "manually forgotten"
                            : entry.action === "auto_forgotten"
                            ? "auto-pruned due to superseding context"
                            : entry.action === "restored"
                            ? "restored from cache"
                            : entry.action}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-strata-text-dim leading-relaxed">
                      <span className="font-mono text-[10px] text-strata-text-dim/80">Reason:</span>{" "}
                      {entry.reason}
                    </div>
                  </div>
                </div>

                {/* Timestamp */}
                <div className="font-mono text-[10px] text-strata-text-dim/80 sm:text-right whitespace-nowrap self-end sm:self-start">
                  {new Date(entry.timestamp).toLocaleString()}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
