"use client";

import { useEffect, useState } from "react";
import { useSpaceStore } from "@/lib/store";
import * as api from "@/lib/api";
import type { ThreadDetail } from "@/lib/types";

interface ThreadPanelProps {
  onRefresh?: () => void;
}

export default function ThreadPanel({ onRefresh }: ThreadPanelProps) {
  const selectedId = useSpaceStore((s) => s.selectedId);
  const setSelected = useSpaceStore((s) => s.setSelected);
  const [thread, setThread] = useState<ThreadDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Reset local UI state the instant the selection changes. This is done
  // during render (React's recommended pattern for "resetting state when a
  // prop changes") rather than in an effect, so the effect below stays
  // focused purely on the async fetch.
  const [trackedId, setTrackedId] = useState(selectedId);
  if (selectedId !== trackedId) {
    setTrackedId(selectedId);
    setActionMsg(null);
    setThread(null);
    setLoading(Boolean(selectedId));
  }

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    api.getThread(selectedId).then((detail) => {
      if (!cancelled) {
        setThread(detail);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  if (!selectedId) return null;

  return (
    <aside className="pointer-events-auto flex flex-col overflow-hidden glass-panel w-[340px] h-[calc(100%-110px)] absolute right-4 top-[85px] z-30 animate-float-in border-[#bfe9ff]/15 focus-within:border-[#bfe9ff]/30 shadow-2xl">
      <div className="flex items-center justify-between border-b border-strata-line px-4 py-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-strata-text-dim">
          Thread
        </span>
        <button
          onClick={() => setSelected(null)}
          aria-label="Close thread panel"
          className="rounded-full p-1 text-strata-text-dim hover:text-strata-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-strata-ember"
        >
          ✕
        </button>
      </div>

      <div className="strata-scroll flex-1 overflow-y-auto px-4 py-4">
        {loading || !thread ? (
          <div className="space-y-2">
            <div className="h-5 w-3/4 animate-pulse rounded bg-strata-surface-raised" />
            <div className="h-4 w-full animate-pulse rounded bg-strata-surface-raised" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-strata-surface-raised" />
          </div>
        ) : (
          <>
            <h2 className="font-display text-xl text-strata-text">{thread.title}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {thread.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-strata-line px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-strata-text-dim"
                >
                  {tag}
                </span>
              ))}
            </div>
            <p className="mt-3 text-sm text-strata-text-dim">{thread.summary}</p>
            <dl className="mt-4 grid grid-cols-2 gap-y-1 font-mono text-[11px] text-strata-text-dim">
              <dt>Source</dt>
              <dd className="text-strata-text">{thread.source}</dd>
              <dt>Messages</dt>
              <dd className="text-strata-text">{thread.messageCount}</dd>
              <dt>Recall weight</dt>
              <dd className="text-strata-text">
                {thread.weight !== undefined ? thread.weight.toFixed(2) : "1.00"}
              </dd>
              <dt>Created</dt>
              <dd className="text-strata-text">
                {new Date(thread.createdAt).toLocaleDateString()}
              </dd>
            </dl>

            <div className="mt-5 space-y-3 border-t border-strata-line pt-4">
              {thread.messages.map((m, i) => (
                <div key={i} className="text-sm">
                  <span className="font-mono text-[10px] uppercase tracking-wide text-strata-text-dim">
                    {m.role}
                  </span>
                  <p className="text-strata-text">{m.content}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex gap-2 border-t border-strata-line p-3">
        <button
          onClick={async () => {
            await api.memify(selectedId);
            setActionMsg(`Memory reinforced.`);
            const refreshed = await api.getThread(selectedId);
            setThread(refreshed);
            if (onRefresh) onRefresh();
          }}
          className="flex-1 rounded-lg border border-strata-line px-3 py-2 font-mono text-[11px] uppercase tracking-wide text-strata-text hover:border-strata-glow hover:text-strata-glow focus-visible:outline focus-visible:outline-2 focus-visible:outline-strata-ember cursor-pointer"
        >
          Memify
        </button>
        <button
          onClick={async () => {
            await api.forget(selectedId);
            setActionMsg(`Removed thread from memory graph.`);
            if (onRefresh) onRefresh();
          }}
          className="flex-1 rounded-lg border border-strata-line px-3 py-2 font-mono text-[11px] uppercase tracking-wide text-strata-text hover:border-strata-ember hover:text-strata-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-strata-ember cursor-pointer"
        >
          Forget
        </button>
      </div>
      {actionMsg && (
        <p className="border-t border-strata-line px-4 py-2 font-mono text-[11px] text-strata-text-dim">
          {actionMsg}
        </p>
      )}
    </aside>
  );
}
