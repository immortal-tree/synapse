"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import MeshLoupeHero from "@/components/MeshLoupeHero";

export default function LandingPage() {
  const [imgError, setImgError] = useState(false);

  return (
    <main className="relative h-dvh w-dvw overflow-hidden bg-strata-base" style={{ "--strata-ember": "#7da1bf" } as React.CSSProperties}>
      {/* Background Layer: Hero Photo or Fallback Gradient */}
      {imgError ? (
        <>
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 80% 60% at 50% 30%, #16181d 0%, #0a0a0c 60%, #050506 100%)",
            }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "linear-gradient(180deg, transparent 0%, rgba(191,233,255,0.04) 50%, transparent 100%)",
            }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="absolute inset-0 select-none overflow-hidden" aria-hidden="true">
          <MeshLoupeHero
            imageSrc="/images/bg.jpg"
            className="!absolute !inset-0 !w-full !h-full !aspect-auto !rounded-none pointer-events-auto"
          />
          {/* Scrim Overlay on top of the image to keep text legible */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse 80% 60% at 50% 30%, rgba(22, 24, 29, 0.25) 0%, rgba(10, 10, 12, 0.75) 60%, rgba(5, 5, 6, 0.95) 100%)",
            }}
          />
          <div
            className="absolute inset-0 opacity-40 pointer-events-none"
            style={{
              backgroundImage:
                "linear-gradient(180deg, transparent 0%, rgba(191,233,255,0.04) 50%, transparent 100%)",
            }}
          />
        </div>
      )}


      {/* overlay content — sits above the canvas, pointer-events off except on the CTA */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between p-6 sm:p-10">
        <header className="flex items-start justify-between font-mono text-[11px] uppercase tracking-[0.2em] text-strata-text-dim">
          <span>Synapse — semantic memory</span>
          <span className="hidden sm:inline">Scan active</span>
        </header>

        <div className="flex flex-1 flex-col items-start justify-center gap-6 max-w-2xl">
          <h1 className="font-display text-[13vw] leading-[0.9] tracking-tight text-strata-text sm:text-[7vw]">
            SYNAPSE
          </h1>
          <p className="max-w-md text-balance text-base text-strata-text-dim sm:text-lg">
            Every conversation you&apos;ve ever had, wired together like neural pathways —
            searchable, connected, and firing instantly to bridge your memories.
          </p>
          <Link
            href="/space"
            className="pointer-events-auto group inline-flex items-center gap-3 rounded-full border border-strata-line bg-strata-surface/80 px-6 py-3 font-mono text-xs uppercase tracking-[0.15em] text-strata-text backdrop-blur transition-colors hover:border-strata-ember hover:text-strata-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-strata-ember"
          >
            Enter the space
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
              →
            </span>
          </Link>
        </div>

        <footer className="flex items-end justify-between font-mono text-[11px] uppercase tracking-[0.2em] text-strata-text-dim">
          <span>Nodes 35 · Clusters 6</span>
          <span>Memory layer v0.1</span>
        </footer>
      </div>
    </main>
  );
}
