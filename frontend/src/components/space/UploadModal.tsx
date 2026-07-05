"use client";

import { useState } from "react";
import { useSpaceStore } from "@/lib/store";
import * as api from "@/lib/api";
import type { IngestStatus } from "@/lib/types";

export default function UploadModal() {
  const open = useSpaceStore((s) => s.uploadModalOpen);
  const setOpen = useSpaceStore((s) => s.setUploadModalOpen);
  const [status, setStatus] = useState<IngestStatus | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  if (!open) return null;

  async function handleFile(file: File) {
    setFileName(file.name);
    setStatus(null);
    await api.runIngestPipeline(file, (s) => setStatus(s));
  }

  function close() {
    setOpen(false);
    setStatus(null);
    setFileName(null);
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-strata-line bg-strata-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg text-strata-text">Ingest a chat export</h2>
          <button
            onClick={close}
            aria-label="Close"
            className="rounded-full p-1 text-strata-text-dim hover:text-strata-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-strata-ember"
          >
            ✕
          </button>
        </div>

        <p className="mt-2 text-sm text-strata-text-dim">
          Drop a ChatGPT or Claude export. This demo runs the same four-stage
          pipeline the real backend will (upload → parse → summarize → tag),
          but results aren&apos;t written back into the graph yet — that&apos;s
          the wiring point for <code className="font-mono text-xs">lib/api.ts</code>.
        </p>

        <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-strata-line px-4 py-8 text-center hover:border-strata-glow">
          <span className="font-mono text-xs uppercase tracking-wide text-strata-text-dim">
            {fileName ?? "Click to choose a file"}
          </span>
          <input
            type="file"
            accept=".json,.html,.zip"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </label>

        {status && (
          <div className="mt-4">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-strata-surface-raised">
              <div
                className="h-full bg-strata-ember transition-all duration-300"
                style={{ width: `${status.progress * 100}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-[11px] uppercase tracking-wide text-strata-text-dim">
              {status.state}
              {status.state === "done" && status.threadsFound
                ? ` · ${status.threadsFound} threads found`
                : ""}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
