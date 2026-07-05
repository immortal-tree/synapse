"use client";

import { useEffect, useState } from "react";
import * as api from "@/lib/api";
import type { GraphResponse } from "@/lib/types";
import GraphCanvas from "@/components/space/GraphCanvas";
import TopBar from "@/components/space/TopBar";
import ClusterLegend from "@/components/space/ClusterLegend";
import ThreadPanel from "@/components/space/ThreadPanel";
import UploadModal from "@/components/space/UploadModal";

export default function SpacePage() {
  const [graph, setGraph] = useState<GraphResponse | null>(null);

  useEffect(() => {
    api.getGraph().then(setGraph);
  }, []);

  return (
    <main className="relative h-dvh w-dvw overflow-hidden bg-strata-base">
      {graph ? (
        <GraphCanvas graph={graph} />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-mono text-xs uppercase tracking-[0.2em] text-strata-text-dim">
          Loading memory graph…
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 z-10">
        <TopBar />
        {graph && (
          <div className="pointer-events-none absolute bottom-4 left-4">
            <ClusterLegend clusters={graph.clusters} />
          </div>
        )}
        <div className="pointer-events-none absolute right-0 top-0 h-full">
          <ThreadPanel />
        </div>
      </div>

      <UploadModal />
    </main>
  );
}
