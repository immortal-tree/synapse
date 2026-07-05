"use client";

import { useEffect, useRef, useState } from "react";
import * as api from "@/lib/api";
import type { QueryResult, GraphNode } from "@/lib/types";
import { useSpaceStore } from "@/lib/store";

export default function SearchBar() {
  const [value, setValue] = useState("");
  const [results, setResults] = useState<QueryResult[]>([]);
  const [open, setOpen] = useState(false);
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const setSelected = useSpaceStore((s) => s.setSelected);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function handleChange(next: string) {
    setValue(next);
    if (!next.trim()) {
      setResults([]);
      setOpen(false);
    }
  }

  // Load the graph nodes on mount
  useEffect(() => {
    api.getGraph()
      .then((g) => setNodes(g.nodes))
      .catch((err) => console.error("Search nodes load failed:", err));
  }, []);

  useEffect(() => {
    if (!value.trim()) return;
    debounceRef.current = setTimeout(() => {
      const q = value.toLowerCase().trim();
      const filtered = nodes
        .filter((node) => {
          const title = (node.label || "").toLowerCase();
          const summary = (node.summary || "").toLowerCase();
          const topic = (node.topic || "").toLowerCase();
          return title.includes(q) || summary.includes(q) || topic.includes(q);
        })
        .map((node) => ({
          thread: {
            id: node.id,
            title: node.label || node.id,
            summary: node.summary || "",
            tags: node.topic ? [node.topic] : [],
            clusterId: node.topic || "General",
            source: "claude" as const,
            messageCount: 0,
            createdAt: node.created_at || "",
            weight: 1.0,
          },
          score: 1.0,
          neighborIds: [],
        }));
      setResults(filtered.slice(0, 10));
      setOpen(true);
    }, 150);
    return () => clearTimeout(debounceRef.current);
  }, [value, nodes]);

  return (
    <div className="pointer-events-auto relative w-48 md:w-64">
      <div className="glass-pill flex items-center gap-2 px-3 py-1.5 w-full focus-within:border-strata-glow/40 focus-within:shadow-[0_0_12px_rgba(191,233,255,0.15)]">
        <span className="text-strata-text-dim text-[11px] select-none">🔍</span>
        <input
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => {
            // Refresh nodes list on focus to capture any updates
            api.getGraph()
              .then((g) => setNodes(g.nodes))
              .catch((err) => console.error(err));
            if (value) setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          placeholder="Search memory space…"
          className="w-full bg-transparent text-[11px] text-strata-text placeholder:text-strata-text-dim focus-visible:outline-none"
        />
      </div>
      {open && results.length > 0 && (
        <ul className="strata-scroll absolute left-0 right-0 top-[calc(100%+8px)] max-h-72 overflow-y-auto rounded-xl border border-[#bfe9ff]/15 bg-[rgba(10,14,26,0.92)] backdrop-blur-md z-30 shadow-2xl p-1 animate-float-in">
          {results.map((r) => (
            <li key={r.thread.id}>
              <button
                onMouseDown={() => {
                  setSelected(r.thread.id);
                  setOpen(false);
                }}
                className="flex w-full flex-col items-start gap-0.5 px-3 py-2 rounded-lg text-left hover:bg-[rgba(191,233,255,0.08)] border border-transparent hover:border-[#bfe9ff]/10 cursor-pointer transition-all duration-150"
              >
                <span className="text-[11px] font-medium text-strata-text line-clamp-1">{r.thread.title}</span>
                <span className="line-clamp-1 text-[9px] text-strata-text-dim">{r.thread.summary}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
