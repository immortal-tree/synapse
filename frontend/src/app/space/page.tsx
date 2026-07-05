"use client";

import { useEffect, useState } from "react";
import * as api from "@/lib/api";
import type { GraphResponse } from "@/lib/types";
import GraphCanvas from "@/components/space/GraphCanvas";
import TopBar from "@/components/space/TopBar";
import ClusterLegend from "@/components/space/ClusterLegend";
import ThreadPanel from "@/components/space/ThreadPanel";
import UploadModal from "@/components/space/UploadModal";
import SearchAskPanel from "@/components/space/SearchAskPanel";
import MemoryActionsPanel from "@/components/space/MemoryActionsPanel";
import AuditLogPanel from "@/components/space/AuditLogPanel";

export default function SpacePage() {
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [activeTab, setActiveTab] = useState<string>("graph");
  const [error, setError] = useState<string | null>(null);
  const fetchGraph = () => {
    api.getGraph()
      .then((g) => {
        setGraph(g);
        setError(null);
      })
      .catch((err) => {
        console.error("Failed to load graph:", err);
        setError("Failed to connect to backend server. Make sure the API server is running on http://localhost:8000.");
      });
  };

  useEffect(() => {
    fetchGraph();
  }, []);

  return (
    <main className="relative flex h-dvh w-dvw flex-col overflow-hidden bg-strata-base" style={{ "--strata-ember": "#38bdf8" } as React.CSSProperties}>
      <div className="z-30 w-full flex-shrink-0">
        <TopBar activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>

      <div className="relative flex-1 w-full overflow-hidden">
        {/* Render GraphCanvas in the background unconditionally if graph exists */}
        {graph && (
          <div className="absolute inset-0 z-0">
            <GraphCanvas graph={graph} />
          </div>
        )}

        {/* Backdrop blur overlay for non-graph tabs */}
        {activeTab !== "graph" && (
          <div className="absolute inset-0 z-10 bg-[#0a0a0c]/65 backdrop-blur-[6px] transition-all duration-300 pointer-events-none" />
        )}

        {/* Tab views floating on top */}
        {activeTab === "graph" && (
          <>
            {error && (
              <div className="absolute inset-0 z-20 flex items-center justify-center p-4 text-center font-mono text-xs uppercase tracking-wide text-strata-ember bg-strata-base/80">
                {error}
              </div>
            )}
            {!graph && !error && (
              <div className="absolute inset-0 z-20 flex items-center justify-center font-mono text-xs uppercase tracking-[0.2em] text-strata-text-dim bg-strata-base">
                Loading memory graph…
              </div>
            )}
            {graph && (
              <div className="pointer-events-none absolute bottom-4 left-4 z-20">
                <ClusterLegend clusters={graph.clusters} />
              </div>
            )}
          </>
        )}

        {activeTab === "search" && (
          <div className="absolute inset-0 z-20 overflow-y-auto p-6 flex justify-center items-start strata-scroll pt-24 pb-12">
            <div className="w-full max-w-4xl animate-float-in">
              <SearchAskPanel graph={graph} />
            </div>
          </div>
        )}

        {activeTab === "memory" && (
          <div className="absolute inset-0 z-20 overflow-y-auto p-6 flex justify-center items-start strata-scroll pt-24 pb-12">
            <div className="w-full max-w-4xl animate-float-in">
              <MemoryActionsPanel graph={graph} onRefresh={fetchGraph} />
            </div>
          </div>
        )}

        {activeTab === "audit" && (
          <div className="absolute inset-0 z-20 overflow-y-auto p-6 flex justify-center items-start strata-scroll pt-24 pb-12">
            <div className="w-full max-w-4xl animate-float-in">
              <AuditLogPanel graph={graph} />
            </div>
          </div>
        )}

        {/* ThreadPanel overlay (slides from the right when selectedId is set) */}
        <div className="pointer-events-none absolute right-0 top-0 h-full z-30">
          <ThreadPanel onRefresh={fetchGraph} />
        </div>
      </div>

      <UploadModal onUploadSuccess={fetchGraph} />
    </main>
  );
}

