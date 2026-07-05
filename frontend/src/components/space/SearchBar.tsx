"use client";

import { useEffect, useRef, useState } from "react";
import * as api from "@/lib/api";
import type { QueryResult } from "@/lib/types";
import { useSpaceStore } from "@/lib/store";

export default function SearchBar() {
  const [value, setValue] = useState("");
  const [results, setResults] = useState<QueryResult[]>([]);
  const [open, setOpen] = useState(false);
  const setSelected = useSpaceStore((s) => s.setSelected);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function handleChange(next: string) {
    setValue(next);
    if (!next.trim()) {
      setResults([]);
      setOpen(false);
    }
  }

  useEffect(() => {
    if (!value.trim()) return;
    debounceRef.current = setTimeout(() => {
      api.query(value).then((r) => {
        setResults(r);
        setOpen(true);
      });
    }, 220);
    return () => clearTimeout(debounceRef.current);
  }, [value]);

  return (
    <div className="pointer-events-auto relative w-full max-w-md">
      <input
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => value && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search your memory…"
        className="w-full rounded-full border border-strata-line bg-strata-surface/90 px-4 py-2.5 text-sm text-strata-text placeholder:text-strata-text-dim backdrop-blur focus-visible:outline focus-visible:outline-2 focus-visible:outline-strata-ember"
      />
      {open && results.length > 0 && (
        <ul className="strata-scroll absolute left-0 right-0 top-[calc(100%+6px)] max-h-72 overflow-y-auto rounded-xl border border-strata-line bg-strata-surface/95 backdrop-blur">
          {results.map((r) => (
            <li key={r.thread.id}>
              <button
                onMouseDown={() => {
                  setSelected(r.thread.id);
                  setOpen(false);
                }}
                className="flex w-full flex-col items-start gap-0.5 px-4 py-2.5 text-left hover:bg-strata-surface-raised"
              >
                <span className="text-sm text-strata-text">{r.thread.title}</span>
                <span className="line-clamp-1 text-xs text-strata-text-dim">{r.thread.summary}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
