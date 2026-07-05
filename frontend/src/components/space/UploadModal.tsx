"use client";

import { useState } from "react";
import { useSpaceStore } from "@/lib/store";
import * as api from "@/lib/api";


interface UploadModalProps {
  onUploadSuccess?: () => void;
}

export default function UploadModal({ onUploadSuccess }: UploadModalProps) {
  const open = useSpaceStore((s) => s.uploadModalOpen);
  const setOpen = useSpaceStore((s) => s.setUploadModalOpen);
  const [status, setStatus] = useState<{ progress: number; state: string; threadsFound?: number } | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleFile(file: File) {
    setFileName(file.name);
    setStatus(null);
    setError(null);
    setUploading(true);

    let pollInterval: ReturnType<typeof setInterval> | null = null;

    // Start polling status progress concurrently
    pollInterval = setInterval(async () => {
      try {
        const progressData = await api.getIngestStatus();
        const progressFraction = progressData.total > 0 ? progressData.processed / progressData.total : 0;
        setStatus({
          progress: progressFraction,
          state: progressData.status === "processing"
            ? `Processing (${progressData.processed}/${progressData.total} threads)`
            : progressData.status === "done" ? "Completing..." : "Initializing...",
        });
      } catch (err) {
        console.warn("Failed to fetch progress status:", err);
      }
    }, 600);

    try {
      const result = await api.uploadIngestFile(file);
      if (pollInterval) clearInterval(pollInterval);
      
      setStatus({
        progress: 1.0,
        state: "Done",
        threadsFound: result.ingested,
      });

      if (onUploadSuccess) {
        onUploadSuccess();
      }
    } catch (err: unknown) {
      console.error(err);
      if (pollInterval) clearInterval(pollInterval);
      setError(err instanceof Error ? err.message : "Failed to ingest conversation export. Make sure your file is a valid Claude export zip or json, and the backend is running with a valid GROQ_API_KEY.");
      setStatus(null);
    } finally {
      setUploading(false);
    }
  }

  function close() {
    setOpen(false);
    setStatus(null);
    setFileName(null);
    setError(null);
    setUploading(false);
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-strata-line bg-strata-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg text-strata-text">Ingest a chat export</h2>
          <button
            onClick={close}
            aria-label="Close"
            className="rounded-full p-1 text-strata-text-dim hover:text-strata-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-strata-ember cursor-pointer"
          >
            ✕
          </button>
        </div>

        <p className="mt-2 text-sm text-strata-text-dim leading-relaxed">
          Drop a Claude <code className="font-mono text-xs">conversations.json</code> or export zip file.
          The backend will parse, summarize, and remember each conversation thread synchronously using Cognee.
        </p>

        <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-strata-line px-4 py-8 text-center hover:border-strata-glow transition-colors">
          <span className="font-mono text-xs uppercase tracking-wide text-strata-text-dim">
            {fileName ?? "Click to choose a file"}
          </span>
          <input
            type="file"
            accept=".json,.zip"
            disabled={uploading}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </label>

        {error && (
          <div className="mt-4 rounded-xl border border-strata-ember/20 bg-strata-ember/5 p-4 text-xs text-strata-ember font-mono leading-relaxed">
            <span className="font-bold">Ingestion Error:</span> {error}
          </div>
        )}

        {status && (
          <div className="mt-4">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-strata-surface-raised">
              <div
                className="h-full bg-strata-ember transition-all duration-300"
                style={{ width: `${status.progress * 100}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-wide text-strata-text-dim">
              {status.state}
              {status.state === "Done" && status.threadsFound !== undefined
                ? ` · ${status.threadsFound} threads ingested`
                : ""}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
