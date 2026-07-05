"use client";

import Link from "next/link";
import { useSpaceStore } from "@/lib/store";
import SearchBar from "./SearchBar";

export default function TopBar() {
  const setUploadModalOpen = useSpaceStore((s) => s.setUploadModalOpen);

  return (
    <div className="pointer-events-none flex items-center gap-4 p-4">
      <Link
        href="/"
        className="pointer-events-auto flex-shrink-0 font-display text-lg text-strata-text hover:text-strata-glow"
      >
        Strata
      </Link>
      <SearchBar />
      <button
        onClick={() => setUploadModalOpen(true)}
        className="pointer-events-auto flex-shrink-0 rounded-full border border-strata-line bg-strata-surface/90 px-4 py-2.5 font-mono text-xs uppercase tracking-wide text-strata-text backdrop-blur hover:border-strata-ember hover:text-strata-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-strata-ember"
      >
        Ingest
      </button>
    </div>
  );
}
