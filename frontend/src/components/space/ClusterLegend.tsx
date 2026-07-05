"use client";

import type { ClusterMeta } from "@/lib/types";
import { useSpaceStore } from "@/lib/store";

export default function ClusterLegend({ clusters }: { clusters: ClusterMeta[] }) {
  const activeClusterIds = useSpaceStore((s) => s.activeClusterIds);
  const toggleCluster = useSpaceStore((s) => s.toggleCluster);
  const allIds = clusters.map((c) => c.id);

  return (
    <div className="pointer-events-auto flex flex-col gap-1 rounded-2xl border border-strata-line bg-strata-surface/80 p-3 backdrop-blur strata-scroll">
      <span className="mb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-strata-text-dim">
        Clusters
      </span>
      {clusters.map((c) => {
        const active = !activeClusterIds || activeClusterIds.has(c.id);
        return (
          <button
            key={c.id}
            onClick={() => toggleCluster(c.id, allIds)}
            title={c.description}
            className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-strata-ember ${
              active ? "opacity-100" : "opacity-35"
            } hover:bg-strata-surface-raised`}
          >
            <span
              className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
              style={{ backgroundColor: c.color, boxShadow: `0 0 8px ${c.color}` }}
            />
            <span className="text-strata-text">{c.label}</span>
          </button>
        );
      })}
    </div>
  );
}
