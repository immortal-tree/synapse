"use client";

import { useState } from "react";
import * as api from "@/lib/api";
import type { GraphResponse } from "@/lib/types";

interface SearchAskPanelProps {
  graph: GraphResponse | null;
}

export default function SearchAskPanel({ graph }: SearchAskPanelProps) {
  const [subMode, setSubMode] = useState<"query" | "search">("query");
  const [queryInput, setQueryInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<unknown>(null);

  // Generate example question chips dynamically from active graph nodes if possible,
  // otherwise fallback to sensible defaults
  const getExampleChips = () => {
    const chips = new Set<string>();
    
    if (graph && graph.nodes && graph.nodes.length > 0) {
      // Pick up to 2 active thread titles
      const activeNodes = graph.nodes.filter(n => n.status === "active");
      activeNodes.slice(0, 2).forEach(n => {
        if (n.label) chips.add(`What is the summary of ${n.label}?`);
      });
      // Pick up to 2 unique topics
      activeNodes.slice(0, 3).forEach(n => {
        if (n.topic) chips.add(`Tell me about ${n.topic}`);
      });
    }

    // Default fallbacks
    chips.add("Explain xv6 signal handling.");
    chips.add("How to resolve Vercel deployment env issues?");
    chips.add("What is the current status of RBC interview prep?");

    return Array.from(chips).slice(0, 4);
  };

  const handleSearch = async (text: string) => {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setResults(null);

    try {
      if (subMode === "query") {
        const res = await api.query(text);
        setResults(res.results);
      } else {
        const res = await api.searchChunks(text);
        setResults(res.results);
      }
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Failed to execute query.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(queryInput);
  };

  const handleChipClick = (chipText: string) => {
    setQueryInput(chipText);
    handleSearch(chipText);
  };

  const renderQueryResults = (data: unknown) => {
    if (!data) return null;
    
    if (typeof data === "string") {
      return (
        <div className="prose prose-invert max-w-none text-sm leading-relaxed text-strata-text bg-[rgba(10,14,26,0.5)] p-5 rounded-xl border border-[#bfe9ff]/15 whitespace-pre-wrap shadow-inner">
          {data}
        </div>
      );
    }

    if (Array.isArray(data)) {
      if (data.length === 0) {
        return <div className="text-center py-6 text-sm text-strata-text-dim">No results returned from query.</div>;
      }
      return (
        <div className="space-y-4">
          {data.map((r, i) => (
            <div key={i} className="p-4 rounded-xl border border-[#bfe9ff]/15 bg-[rgba(10,14,26,0.5)] text-sm text-strata-text leading-relaxed">
              {typeof r === "string" ? r : JSON.stringify(r, null, 2)}
            </div>
          ))}
        </div>
      );
    }

    if (typeof data === "object") {
      const obj = data as Record<string, unknown>;
      const possibleText = obj.text || obj.answer || obj.summary || obj.content;
      if (typeof possibleText === "string") {
        return (
          <div className="prose prose-invert max-w-none text-sm leading-relaxed text-strata-text bg-[rgba(10,14,26,0.5)] p-5 rounded-xl border border-[#bfe9ff]/15 whitespace-pre-wrap">
            {possibleText}
          </div>
        );
      }
      return (
        <pre className="text-xs text-strata-text-dim bg-[rgba(10,14,26,0.5)] p-4 rounded-xl border border-[#bfe9ff]/15 overflow-x-auto font-mono">
          {JSON.stringify(data, null, 2)}
        </pre>
      );
    }

    return <div className="text-sm text-strata-text">{String(data)}</div>;
  };

  const renderSearchResults = (data: unknown) => {
    if (!data) return null;
    const list = Array.isArray(data) ? data : [data];
    if (list.length === 0) {
      return <div className="text-center py-8 text-sm text-strata-text-dim">No matching chunks found.</div>;
    }
    return (
      <div className="space-y-3">
        {list.map((r: unknown, i: number) => {
          let text = "";
          let score: number | null = null;
          
          if (typeof r === "string") {
            text = r;
          } else if (r && typeof r === "object") {
            const obj = r as Record<string, unknown>;
            text = String(obj.text || obj.content || obj.val || JSON.stringify(r));
            if (typeof obj.score === "number") {
              score = obj.score;
            }
          }

          return (
            <div key={i} className="p-4 rounded-xl border border-[#bfe9ff]/15 bg-[rgba(10,14,26,0.4)] hover:border-[#bfe9ff]/45 transition-all">
              <p className="text-sm text-strata-text leading-relaxed whitespace-pre-wrap">{text}</p>
              {score !== null && (
                <div className="mt-2 flex justify-end">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-strata-text-dim bg-[rgba(10,14,26,0.6)] px-2 py-0.5 rounded border border-strata-line/40">
                    Relevance Score: {score.toFixed(4)}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="w-full max-w-4xl p-6 glass-panel h-fit animate-float-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-strata-line/40 pb-4 mb-6 gap-4">
        <div>
          <h2 className="font-display text-lg text-strata-text uppercase tracking-wide">
            Semantic Query & Search
          </h2>
          <p className="text-xs text-strata-text-dim mt-0.5">
            Interact directly with your Cognee-managed memory layer
          </p>
        </div>
        
        {/* Toggle between Query and Search modes */}
        <div className="flex rounded-lg border border-strata-line/40 bg-strata-base/40 p-1 self-start">
          <button
            onClick={() => {
              setSubMode("query");
              setResults(null);
              setError(null);
            }}
            className={`rounded-md px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition-all duration-200 cursor-pointer ${
              subMode === "query"
                ? "bg-strata-ember text-strata-base font-semibold"
                : "text-strata-text-dim hover:text-strata-text"
            }`}
          >
            Ask (Synthesized)
          </button>
          <button
            onClick={() => {
              setSubMode("search");
              setResults(null);
              setError(null);
            }}
            className={`rounded-md px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition-all duration-200 cursor-pointer ${
              subMode === "search"
                ? "bg-strata-ember text-strata-base font-semibold"
                : "text-strata-text-dim hover:text-strata-text"
            }`}
          >
            Browse Chunks
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex gap-2">
          <input
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder={
              subMode === "query"
                ? "Ask a natural language question (e.g. 'what scheduling algorithms did I implement?')"
                : "Search for specific keywords or concepts..."
            }
            className="flex-1 rounded-xl border border-strata-line/40 bg-strata-base/30 px-4 py-3 text-sm text-strata-text placeholder:text-strata-text-dim focus-visible:outline-none focus:border-[#bfe9ff]/45 shadow-inner"
          />
          <button
            type="submit"
            disabled={loading || !queryInput.trim()}
            className="glass-pill px-6 font-mono text-[10px] uppercase tracking-wider text-strata-text disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            {loading ? "Querying..." : "Submit"}
          </button>
        </div>

        {/* Example Chip List */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-strata-text-dim mr-1">
            Try asking:
          </span>
          {getExampleChips().map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleChipClick(chip)}
              className="rounded-full border border-strata-line/30 bg-strata-base/30 px-3 py-1 font-mono text-[9px] text-strata-text-dim hover:border-[#bfe9ff]/40 hover:text-strata-text cursor-pointer transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>
      </form>

      {/* Response Box */}
      <div className="mt-8 border-t border-strata-line/40 pt-6">
        <h3 className="font-mono text-[10px] uppercase tracking-widest text-strata-text-dim mb-3">
          Query Output
        </h3>

        {loading && (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-strata-line/40 border-t-strata-ember" />
            <p className="font-mono text-[10px] uppercase tracking-wider text-strata-text-dim animate-pulse">
              Retrieving from Cognee memory graph…
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-strata-ember/20 bg-strata-ember/5 p-4 text-sm text-strata-ember font-mono leading-relaxed">
            <span className="font-bold">Error:</span> {error}
          </div>
        )}

        {!loading && !error && results === null && (
          <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-strata-line/30 text-sm text-strata-text-dim font-mono">
            Enter a query above to see output.
          </div>
        )}

        {!loading && !error && results !== null && (
          <div className="max-h-[50vh] overflow-y-auto strata-scroll pr-1">
            {subMode === "query" ? renderQueryResults(results) : renderSearchResults(results)}
          </div>
        )}
      </div>
    </div>
  );
}
