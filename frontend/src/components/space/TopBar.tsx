"use client";

import Link from "next/link";
import { useSpaceStore } from "@/lib/store";
import SearchBar from "./SearchBar";

interface TopBarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function TopBar({ activeTab, setActiveTab }: TopBarProps) {
  const setUploadModalOpen = useSpaceStore((s) => s.setUploadModalOpen);

  return (
    <header className="pointer-events-none absolute top-4 left-4 right-4 z-30 flex flex-wrap items-center justify-between gap-3">
      {/* Brand Pill */}
      <div className="glass-pill pointer-events-auto px-4 py-2.5 flex items-center gap-2 hover:border-strata-glow/30 hover:shadow-[0_0_15px_rgba(191,233,255,0.15)]">
        <Link
          href="/"
          className="font-display text-sm font-bold tracking-wider text-strata-text hover:text-strata-glow"
        >
          SYNAPSE
        </Link>
        <span className="h-1.5 w-1.5 rounded-full bg-strata-glow animate-pulse" />
      </div>

      {/* Navigation Tabs Pill Wrapper */}
      <div className="glass-pill pointer-events-auto flex items-center gap-1 p-1">
        {[
          { id: "graph", label: "Graph View" },
          { id: "search", label: "Search & Ask" },
          { id: "memory", label: "Memory Actions" },
          { id: "audit", label: "Audit Log" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-full px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-wider transition-all duration-200 cursor-pointer ${
              activeTab === tab.id
                ? "bg-strata-ember text-strata-base font-semibold shadow-[0_0_10px_rgba(125,161,191,0.3)] border border-strata-ember/20"
                : "text-strata-text-dim hover:text-strata-text hover:bg-strata-surface/40"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Action / Search Group */}
      <div className="flex items-center gap-2">
        {/* Only show search bar in graph tab to avoid redundancy with Search & Ask tab */}
        {activeTab === "graph" && <SearchBar />}
        
        <button
          onClick={() => setUploadModalOpen(true)}
          className="glass-pill pointer-events-auto flex-shrink-0 border-strata-ember/25 px-4 py-2 font-mono text-[10px] uppercase tracking-wider text-strata-text hover:border-strata-ember hover:text-strata-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-strata-ember cursor-pointer"
        >
          ↑ Ingest
        </button>
      </div>
    </header>
  );
}
