"use client";

import type { ClusterMeta } from "@/lib/types";
import { useSpaceStore } from "@/lib/store";

export default function ClusterLegend({ clusters }: { clusters: ClusterMeta[] }) {
  const activeClusterIds = useSpaceStore((s) => s.activeClusterIds);
  const toggleCluster = useSpaceStore((s) => s.toggleCluster);
  const allIds = clusters.map((c) => c.id);

  return (
    <div className="pointer-events-none flex flex-col gap-1.5 max-h-[45vh] overflow-y-auto strata-scroll p-1 animate-float-in">
      <div className="glass-pill px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-strata-text-dim w-max pointer-events-auto select-none">
        Clusters
      </div>
      {clusters.map((c) => {
        const active = !activeClusterIds || activeClusterIds.has(c.id);
        return (
          <button
            key={c.id}
            onClick={() => toggleCluster(c.id, allIds)}
            title={c.description}
            className={`glass-pill pointer-events-auto flex items-center gap-2 px-3 py-1.5 text-left text-xs transition-all duration-200 cursor-pointer ${
              active ? "opacity-100 border-[#bfe9ff]/30 shadow-[0_0_10px_rgba(191,233,255,0.15)]" : "opacity-40"
            }`}
          >
            <span
              className="h-2 w-2 flex-shrink-0 rounded-full"
              style={{ backgroundColor: c.color, boxShadow: `0 0 6px ${c.color}` }}
            />
            <span className="text-[10px] font-mono text-strata-text">{c.label}</span>
          </button>
        );
      })}
    </div>
  );
}
