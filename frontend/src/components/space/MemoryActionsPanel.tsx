"use client";

import { useState } from "react";
import * as api from "@/lib/api";
import type { GraphResponse } from "@/lib/types";

interface MemoryActionsPanelProps {
  graph: GraphResponse | null;
  onRefresh: () => void;
}

export default function MemoryActionsPanel({ graph, onRefresh }: MemoryActionsPanelProps) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"forget" | "restore" | "reset" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const threads = graph?.nodes || [];

  const handleForget = async (threadId: string) => {
    setPendingId(threadId);
    setPendingAction("forget");
    setActionError(null);
    setActionSuccess(null);

    try {
      await api.forget(threadId);
      setActionSuccess(`Successfully forgot thread.`);
      onRefresh();
    } catch (err: unknown) {
      console.error(err);
      setActionError(err instanceof Error ? err.message : "Failed to forget thread.");
    } finally {
      setPendingId(null);
      setPendingAction(null);
    }
  };

  const handleRestore = async (threadId: string) => {
    setPendingId(threadId);
    setPendingAction("restore");
    setActionError(null);
    setActionSuccess(null);

    try {
      await api.restoreThread(threadId);
      setActionSuccess(`Successfully restored thread.`);
      onRefresh();
    } catch (err: unknown) {
      console.error(err);
      setActionError(err instanceof Error ? err.message : "Failed to restore thread. Check if LLM API Key is configured.");
    } finally {
      setPendingId(null);
      setPendingAction(null);
    }
  };

  const handleReset = async () => {
    if (!confirm("Are you sure you want to completely wipe all ingested threads and memory logs? This cannot be undone.")) return;
    
    setPendingAction("reset");
    setActionError(null);
    setActionSuccess(null);

    try {
      await api.resetMemory();
      setActionSuccess("All memory graph database records and local registers reset successfully.");
      onRefresh();
    } catch (err: unknown) {
      console.error(err);
      setActionError(err instanceof Error ? err.message : "Failed to reset memory.");
    } finally {
      setPendingAction(null);
    }
  };

  const getStatusStyle = (status?: string) => {
    switch (status) {
      case "active":
        return "border-emerald-500/20 bg-emerald-500/10 text-emerald-400";
      case "forgotten":
        return "border-strata-line/40 bg-strata-base/40 text-strata-text-dim";
      case "superseded":
        return "border-amber-500/20 bg-amber-500/10 text-amber-400";
      default:
        return "border-strata-line/40 bg-strata-base/40 text-strata-text";
    }
  };

  return (
    <div className="w-full max-w-5xl p-6 glass-panel h-fit animate-float-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-strata-line/40 pb-4 mb-6 gap-4">
        <div>
          <h2 className="font-display text-lg text-strata-text uppercase tracking-wide">
            Memory Lifecycles
          </h2>
          <p className="text-xs text-strata-text-dim mt-0.5">
            Manage individual conversation threads and enforce forgetting policies
          </p>
        </div>

        <button
          onClick={handleReset}
          disabled={pendingAction === "reset"}
          className="glass-pill px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-strata-ember border-strata-ember/30 hover:border-strata-ember hover:bg-strata-ember/10 disabled:opacity-40 cursor-pointer transition-all duration-200"
        >
          {pendingAction === "reset" ? "Resetting Space..." : "Reset Space"}
        </button>
      </div>

      {actionError && (
        <div className="mb-4 rounded-xl border border-strata-ember/20 bg-strata-ember/10 p-4 text-xs text-strata-ember font-mono">
          <span className="font-bold">Action Failed:</span> {actionError}
        </div>
      )}

      {actionSuccess && (
        <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs text-emerald-400 font-mono">
          {actionSuccess}
        </div>
      )}

      {threads.length === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-strata-line/30 p-6 text-center">
          <p className="text-sm text-strata-text-dim font-mono mb-2">No threads ingested yet.</p>
          <p className="text-xs text-strata-text-dim max-w-sm">
            Click the &quot;Ingest&quot; button in the top right to upload a conversation zip or json file to see active threads here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto strata-scroll">
          <table className="w-full border-collapse text-left font-sans text-xs">
            <thead>
              <tr className="border-b border-strata-line/40 font-mono text-[10px] uppercase tracking-wider text-strata-text-dim">
                <th className="pb-3 pr-4 font-normal">Thread (Title)</th>
                <th className="pb-3 px-4 font-normal">Topic</th>
                <th className="pb-3 px-4 font-normal">Status</th>
                <th className="pb-3 px-4 font-normal">Last Updated</th>
                <th className="pb-3 pl-4 font-normal text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-strata-line/20">
              {threads.map((thread) => {
                const isPending = pendingId === thread.id;
                const isForgotten = thread.status === "forgotten";
                
                return (
                  <tr key={thread.id} className="hover:bg-[rgba(191,233,255,0.04)] transition-colors">
                    <td className="py-4.5 pr-4 align-top max-w-xs">
                      <div className="font-medium text-strata-text text-sm mb-1">{thread.label || thread.id}</div>
                      <div className="line-clamp-2 text-strata-text-dim text-[11px] leading-relaxed">
                        {thread.summary || "No summary provided."}
                      </div>
                    </td>
                    <td className="py-4.5 px-4 align-top font-mono text-[11px] text-strata-text-dim whitespace-nowrap">
                      {thread.topic || "General"}
                    </td>
                    <td className="py-4.5 px-4 align-top whitespace-nowrap">
                      <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide ${getStatusStyle(thread.status)}`}>
                        {thread.status || "active"}
                      </span>
                    </td>
                    <td className="py-4.5 px-4 align-top font-mono text-[11px] text-strata-text-dim whitespace-nowrap">
                      {thread.created_at ? new Date(thread.created_at).toLocaleString() : "Unknown"}
                    </td>
                    <td className="py-4.5 pl-4 align-top text-right whitespace-nowrap">
                      <div className="flex gap-2 justify-end">
                        {/* Forget Action */}
                        <button
                          onClick={() => handleForget(thread.id)}
                          disabled={isForgotten || isPending}
                          className="glass-pill px-3 py-1.5 font-mono text-[9px] uppercase tracking-wider text-strata-text disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-transparent hover:border-[#bfe9ff]/20 transition-all duration-200"
                        >
                          {isPending && pendingAction === "forget" ? "Forgetting..." : "Forget"}
                        </button>
                        
                        {/* Restore Action */}
                        <button
                          onClick={() => handleRestore(thread.id)}
                          disabled={!isForgotten || isPending}
                          className="glass-pill px-3 py-1.5 font-mono text-[9px] uppercase tracking-wider text-strata-text disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-transparent hover:border-[#bfe9ff]/20 transition-all duration-200"
                        >
                          {isPending && pendingAction === "restore" ? "Restoring..." : "Restore"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
