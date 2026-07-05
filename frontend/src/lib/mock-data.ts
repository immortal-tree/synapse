import type {
  ClusterMeta,
  ThreadSummary,
  ThreadDetail,
  GraphNode,
  GraphEdge,
} from "./types";

// Deterministic PRNG so node layout is stable across server/client renders
// (avoids hydration mismatches) without needing a fixed random seed file.
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(1337);

export const CLUSTERS: ClusterMeta[] = [
  {
    id: "systems",
    label: "Systems & Infra",
    color: "#4DD8FF",
    description: "OS internals, scheduling, deployment, low-level debugging",
  },
  {
    id: "web",
    label: "Web & Frontend",
    color: "#B48CFF",
    description: "React/Next apps, UI polish, animation, shipping bugs",
  },
  {
    id: "ai",
    label: "AI & ML",
    color: "#8CFFB4",
    description: "Model APIs, embeddings, prompting, agent pipelines",
  },
  {
    id: "career",
    label: "Career & Resume",
    color: "#FFC24D",
    description: "Internship applications, resume bullets, interview prep",
  },
  {
    id: "theory",
    label: "Coursework & Theory",
    color: "#FF6B9D",
    description: "Algorithms, DBMS, automata, exam-oriented review",
  },
  {
    id: "hackathon",
    label: "Hackathon & Ideas",
    color: "#FF7A59",
    description: "Project ideas, pitch decks, rapid prototyping",
  },
];

type SeedThread = Omit<ThreadSummary, "createdAt" | "messageCount" | "weight"> & {
  daysAgo: number;
};

const SEED: SeedThread[] = [
  // systems
  { id: "t01", clusterId: "systems", source: "claude", title: "xv6 signal handling walkthrough", summary: "Traced how xv6 delivers signals across the RISC-V trap frame and where a custom handler needs to hook in.", tags: ["xv6", "riscv", "os"], daysAgo: 62 },
  { id: "t02", clusterId: "systems", source: "chatgpt", title: "CPU scheduler with linked lists", summary: "Built a round-robin scheduler in C using an intrusive linked list for the ready queue.", tags: ["c", "scheduling"], daysAgo: 88 },
  { id: "t03", clusterId: "systems", source: "claude", title: "Deadlock detection via wait-for graphs", summary: "Worked through cycle detection for deadlock detection and how it maps to banker's algorithm.", tags: ["os", "deadlock"], daysAgo: 40 },
  { id: "t04", clusterId: "systems", source: "claude", title: "Vercel split frontend/backend deploy failure", summary: "Debugged a layered deploy failure across two Vercel projects — import rewrites and env var scoping were the culprits.", tags: ["vercel", "deployment"], daysAgo: 9 },
  { id: "t05", clusterId: "systems", source: "chatgpt", title: "Process tree simulation in C", summary: "Modeled parent/child process trees with fork() bookkeeping for a coursework assignment.", tags: ["c", "processes"], daysAgo: 120 },
  { id: "t06", clusterId: "systems", source: "claude", title: "Memory management: paging vs segmentation", summary: "Compared paging and segmentation trade-offs ahead of an OS midterm.", tags: ["os", "memory"], daysAgo: 45 },
  { id: "t07", clusterId: "systems", source: "claude", title: "Env var config across split services", summary: "Sorted out which environment variables belong at build time vs runtime for a two-service deploy.", tags: ["devops"], daysAgo: 8 },

  // web
  { id: "t08", clusterId: "web", source: "claude", title: "Motion Lore landing page parallax stage", summary: "Built a paper-cut parallax hero using layered SVG/PNG assets and mouse-driven depth.", tags: ["nextjs", "animation"], daysAgo: 21 },
  { id: "t09", clusterId: "web", source: "claude", title: "Forge: reorienting a 3D force graph", summary: "Prompted an agentic coding tool to reflow a react-force-graph-3d layout into a top-down tree while keeping 3D rendering.", tags: ["three.js", "graph"], daysAgo: 15 },
  { id: "t10", clusterId: "web", source: "chatgpt", title: "Glassmorphic floating search bar", summary: "Iterated on a frosted-glass search bar with draggable modals for RoadWatch's UI.", tags: ["css", "ui"], daysAgo: 55 },
  { id: "t11", clusterId: "web", source: "claude", title: "Howler.js ambient audio layer", summary: "Wired up looping ambient audio with fade-in/out tied to scroll position.", tags: ["audio", "react"], daysAgo: 70 },
  { id: "t12", clusterId: "web", source: "claude", title: "Typewriter animation without layout shift", summary: "Fixed a typewriter effect that was causing cumulative layout shift on mount.", tags: ["react", "css"], daysAgo: 68 },
  { id: "t13", clusterId: "web", source: "chatgpt", title: "Mobile responsiveness pass on RoadWatch", summary: "Reworked breakpoints so the chatbot panel doesn't collide with the map on small screens.", tags: ["responsive", "css"], daysAgo: 50 },
  { id: "t14", clusterId: "web", source: "claude", title: "Petal canvas particle system", summary: "Built a lightweight canvas particle field (falling petals) that stays under 2ms per frame.", tags: ["canvas", "performance"], daysAgo: 71 },

  // ai
  { id: "t15", clusterId: "ai", source: "claude", title: "Gemini-powered ballet subtitle generator", summary: "Designed the prompt + pipeline for turning ballet motion cues into timed subtitles via Gemini.", tags: ["gemini", "pipeline"], daysAgo: 22 },
  { id: "t16", clusterId: "ai", source: "claude", title: "WorldQuant alpha-expression bot", summary: "Wrote a Python bot that calls the Anthropic API to generate and score alpha expressions for BRAIN.", tags: ["anthropic-api", "finance"], daysAgo: 100 },
  { id: "t17", clusterId: "ai", source: "chatgpt", title: "Bayesian updating for IPL Akinator", summary: "Worked through how each yes/no answer should update the posterior over candidate players.", tags: ["bayesian", "python"], daysAgo: 34 },
  { id: "t18", clusterId: "ai", source: "claude", title: "Groq for low-latency chat responses", summary: "Swapped a chatbot panel's inference backend to Groq to cut round-trip latency.", tags: ["groq", "latency"], daysAgo: 52 },
  { id: "t19", clusterId: "ai", source: "claude", title: "Fivetran to dbt to Gemini ADK pipeline", summary: "Mapped the Auto Memory data pipeline from ingestion through transformation to the agent layer.", tags: ["dbt", "pipeline"], daysAgo: 130 },
  { id: "t20", clusterId: "ai", source: "chatgpt", title: "LLaMA 4 Scout for geospatial VLM tasks", summary: "Evaluated a vision-language model for reading road-damage photos in RoadWatch's pipeline.", tags: ["vlm", "geospatial"], daysAgo: 58 },

  // career
  { id: "t21", clusterId: "career", source: "claude", title: "Resume rewrite for Data Analyst internship", summary: "Rewrote bullets to foreground SQL and dashboarding work for a Learntricks Edutech application.", tags: ["resume"], daysAgo: 30 },
  { id: "t22", clusterId: "career", source: "claude", title: "Amazon ML Summer School application pass", summary: "Tightened the ML Summer School application to lead with the WorldQuant BRAIN result.", tags: ["resume", "ml"], daysAgo: 28 },
  { id: "t23", clusterId: "career", source: "claude", title: "RoadWatch bullets rewritten from the repo", summary: "Rewrote resume bullets for RoadWatch to match what's actually in the GitHub repo, not the pitch version.", tags: ["resume"], daysAgo: 6 },
  { id: "t24", clusterId: "career", source: "claude", title: "SDE interview prep: three featured projects", summary: "Settled on IPL Akinator, RoadWatch, and Agglomeration 2.0 as the three projects to lead with.", tags: ["interview"], daysAgo: 3 },
  { id: "t25", clusterId: "career", source: "chatgpt", title: "STAR-format answers for behavioral rounds", summary: "Drafted STAR-format stories from the BRAIN research consultant role for behavioral interview rounds.", tags: ["interview"], daysAgo: 2 },

  // theory
  { id: "t26", clusterId: "theory", source: "claude", title: "NP-completeness reductions practice set", summary: "Worked through reduction proofs for a Theory of Computation problem set.", tags: ["toc", "np-complete"], daysAgo: 41 },
  { id: "t27", clusterId: "theory", source: "chatgpt", title: "Normalization: 2NF vs 3NF vs BCNF", summary: "Clarified functional dependency edge cases that separate 3NF from BCNF.", tags: ["dbms"], daysAgo: 44 },
  { id: "t28", clusterId: "theory", source: "claude", title: "Master theorem edge cases", summary: "Went through recurrence relations where the master theorem doesn't cleanly apply.", tags: ["algorithms"], daysAgo: 39 },
  { id: "t29", clusterId: "theory", source: "claude", title: "Java functional interfaces quiz prep", summary: "Reviewed functional interfaces and HashMap internals ahead of a Java assessment.", tags: ["java"], daysAgo: 47 },
  { id: "t30", clusterId: "theory", source: "chatgpt", title: "Marketing: pricing strategy quiz", summary: "Interactive quiz format covering NPD and distribution-channel decisions.", tags: ["marketing"], daysAgo: 90 },

  // hackathon
  { id: "t31", clusterId: "hackathon", source: "claude", title: "AI Research Radar vs Product Drift Radar", summary: "Compared two hackathon ideas for the Google Cloud Rapid Agent Hackathon and recommended AI Research Radar.", tags: ["hackathon", "idea"], daysAgo: 95 },
  { id: "t32", clusterId: "hackathon", source: "claude", title: "Sonder deliberation engine concept", summary: "Scoped a deliberation-engine idea for a productivity-track hackathon.", tags: ["hackathon", "idea"], daysAgo: 84 },
  { id: "t33", clusterId: "hackathon", source: "chatgpt", title: "IPL Akinator hackathon pitch deck", summary: "Structured a pitch deck around the Bayesian guessing mechanic and demo flow.", tags: ["pitch"], daysAgo: 33 },
  { id: "t34", clusterId: "hackathon", source: "claude", title: "Zero-to-One idea stress-tester", summary: "Built a self-contained HTML tool with Three.js components for stress-testing new project ideas.", tags: ["three.js", "tool"], daysAgo: 18 },
  { id: "t35", clusterId: "hackathon", source: "claude", title: "Drone routing algorithm sketch", summary: "Sketched a coverage-path-planning approach for a drone routing side idea.", tags: ["algorithms", "idea"], daysAgo: 140 },
];

function hashToUnit(str: string, salt: number): number {
  let h = salt;
  for (let i = 0; i < str.length; i++) h = (Math.imul(h ^ str.charCodeAt(i), 2654435761) >>> 0);
  return (h >>> 0) / 4294967295;
}

export const THREADS: ThreadSummary[] = SEED.map((s) => {
  const createdAt = new Date(Date.now() - s.daysAgo * 86400000).toISOString();
  return {
    ...s,
    createdAt,
    messageCount: 6 + Math.floor(hashToUnit(s.id, 1) * 40),
    weight: 0.35 + hashToUnit(s.id, 2) * 0.6,
  };
});

const THREAD_BODY: Record<string, ThreadDetail["messages"]> = {};
function bodyFor(t: ThreadSummary): ThreadDetail["messages"] {
  if (THREAD_BODY[t.id]) return THREAD_BODY[t.id];
  const msgs: ThreadDetail["messages"] = [
    { role: "user", content: `Can you help me with: ${t.title.toLowerCase()}?` },
    { role: "assistant", content: t.summary },
    { role: "user", content: "That worked — can we take it a step further?" },
    { role: "assistant", content: "Sure — here's how I'd extend it from here, plus one edge case worth checking." },
  ];
  THREAD_BODY[t.id] = msgs;
  return msgs;
}

export function getThreadDetail(id: string): ThreadDetail | null {
  const t = THREADS.find((x) => x.id === id);
  if (!t) return null;
  return { ...t, messages: bodyFor(t) };
}

// ---- Graph layout -------------------------------------------------------
// Each cluster gets a center on a large sphere; nodes jitter around it.
// This mirrors Cortex's approach of clustering an embedding-derived layout
// in 3D, just precomputed instead of derived from a live embedding model.

const CLUSTER_CENTERS: Record<string, [number, number, number]> = {};
CLUSTERS.forEach((c, i) => {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const y = 1 - (i / (CLUSTERS.length - 1)) * 2;
  const radiusAtY = Math.sqrt(1 - y * y);
  const theta = golden * i;
  const R = 13;
  CLUSTER_CENTERS[c.id] = [
    Math.cos(theta) * radiusAtY * R,
    y * R * 0.7,
    Math.sin(theta) * radiusAtY * R,
  ];
});

export const GRAPH_NODES: GraphNode[] = THREADS.map((t) => {
  const center = CLUSTER_CENTERS[t.clusterId];
  const jitter = () => (rng() - 0.5) * 6.5;
  return {
    id: t.id,
    clusterId: t.clusterId,
    position: [center[0] + jitter(), center[1] + jitter(), center[2] + jitter()],
  };
});

const nodeById = new Map(GRAPH_NODES.map((n) => [n.id, n]));
function dist(a: string, b: string): number {
  const pa = nodeById.get(a)!.position;
  const pb = nodeById.get(b)!.position;
  return Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
}

export const GRAPH_EDGES: GraphEdge[] = (() => {
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  const add = (a: string, b: string, strength: number) => {
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (seen.has(key) || a === b) return;
    seen.add(key);
    edges.push({ source: a, target: b, strength });
  };

  // connect each node to its 2 nearest same-cluster neighbors
  for (const cluster of CLUSTERS) {
    const members = GRAPH_NODES.filter((n) => n.clusterId === cluster.id).map((n) => n.id);
    for (const id of members) {
      const ranked = members
        .filter((o) => o !== id)
        .sort((a, b) => dist(id, a) - dist(id, b))
        .slice(0, 2);
      ranked.forEach((o, idx) => add(id, o, idx === 0 ? 0.85 : 0.55));
    }
  }

  // hand-picked cross-cluster bridges — semantically real connections
  const bridges: [string, string, number][] = [
    ["t23", "t24", 0.7], // RoadWatch rewrite -> interview prep
    ["t09", "t34", 0.5], // Forge 3D graph -> Zero-to-One 3D tool
    ["t16", "t22", 0.6], // WorldQuant bot -> ML Summer School app
    ["t20", "t23", 0.45], // RoadWatch VLM -> RoadWatch resume bullets
    ["t33", "t17", 0.55], // Akinator pitch -> Akinator Bayesian logic
    ["t04", "t07", 0.6], // Vercel deploy failure -> env var config
    ["t31", "t35", 0.35], // hackathon idea evaluation -> drone routing idea
  ];
  bridges.forEach(([a, b, s]) => add(a, b, s));

  return edges;
})();
