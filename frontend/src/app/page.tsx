import Link from "next/link";
import ContourField from "@/components/landing/ContourField";

export default function LandingPage() {
  return (
    <main className="relative h-dvh w-dvw overflow-hidden bg-strata-base">
      {/* atmospheric backdrop standing in for a hero photograph — swap for
          an <Image> here if/when a real photographic asset exists */}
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

      <ContourField />

      {/* overlay content — sits above the canvas, pointer-events off except on the CTA */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between p-6 sm:p-10">
        <header className="flex items-start justify-between font-mono text-[11px] uppercase tracking-[0.2em] text-strata-text-dim">
          <span>Strata — semantic memory</span>
          <span className="hidden sm:inline">Scan active</span>
        </header>

        <div className="flex flex-1 flex-col items-start justify-center gap-6 max-w-2xl">
          <h1 className="font-display text-[13vw] leading-[0.9] tracking-tight text-strata-text sm:text-[7vw]">
            Strata
          </h1>
          <p className="max-w-md text-balance text-base text-strata-text-dim sm:text-lg">
            Every conversation you&apos;ve ever had, laid out like sediment —
            searchable, connected, and never started from scratch again.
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
