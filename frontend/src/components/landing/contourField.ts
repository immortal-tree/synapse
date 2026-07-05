import { createNoise2D } from "simplex-noise";

export interface ContourFieldGeometry {
  count: number;
  /** [x, y, z, rotationY, scaleY] per instance, flattened */
  transforms: Float32Array;
  phases: Float32Array;
  amplitudes: Float32Array;
}

export interface ContourFieldOptions {
  halfWidth: number;
  halfDepth: number;
  resolutionX: number;
  resolutionZ: number;
  levels: number;
  bandWidth: number;
  seed?: number;
}

// tiny deterministic PRNG for jitter/phase — keeps the field reproducible
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a topographic-contour-like scatter of instance transforms.
 * We sample a fractal noise field over a grid, keep only samples that land
 * within a thin band around one of several threshold levels (mirroring how
 * a contour map only draws lines at fixed elevation steps), then orient
 * each surviving fragment tangent to the local gradient so groups of
 * fragments read as flowing lines rather than a random scatter.
 */
export function buildContourField(opts: ContourFieldOptions): ContourFieldGeometry {
  const {
    halfWidth,
    halfDepth,
    resolutionX,
    resolutionZ,
    levels,
    bandWidth,
    seed = 7,
  } = opts;

  const rng = mulberry32(seed);
  const noise2D = createNoise2D(rng);

  const fractal = (x: number, z: number) =>
    (noise2D(x * 1.6, z * 1.6) * 0.55 +
      noise2D(x * 3.4 + 41.2, z * 3.4 + 41.2) * 0.3 +
      noise2D(x * 7.1 + 88.7, z * 7.1 + 88.7) * 0.15 +
      1) /
    2; // normalize roughly into 0..1

  const levelValues = Array.from({ length: levels }, (_, i) => (i + 1) / (levels + 1));

  const transforms: number[] = [];
  const phases: number[] = [];
  const amplitudes: number[] = [];
  const eps = 0.01;

  for (let iz = 0; iz < resolutionZ; iz++) {
    for (let ix = 0; ix < resolutionX; ix++) {
      const nx = (ix / (resolutionX - 1)) * 2 - 1;
      const nz = (iz / (resolutionZ - 1)) * 2 - 1;
      const n = fractal(nx, nz);

      let matched = false;
      for (const level of levelValues) {
        if (Math.abs(n - level) < bandWidth) {
          matched = true;
          break;
        }
      }
      if (!matched) continue;

      // local gradient -> tangent direction, so fragments align with the
      // "contour line" they belong to instead of pointing randomly
      const nx2 = fractal(nx + eps, nz);
      const nz2 = fractal(nx, nz + eps);
      const gx = nx2 - n;
      const gz = nz2 - n;
      const rotationY = Math.atan2(gx, gz) + Math.PI / 2;

      const jitterX = (rng() - 0.5) * (2 / resolutionX) * halfWidth * 1.4;
      const jitterZ = (rng() - 0.5) * (2 / resolutionZ) * halfDepth * 1.4;

      const x = nx * halfWidth + jitterX;
      const z = nz * halfDepth + jitterZ;
      const scaleY = 0.5 + fractal(nx * 2.2 + 5, nz * 2.2 + 5) * 1.6;
      const y = scaleY / 2;

      transforms.push(x, y, z, rotationY, scaleY);
      phases.push(rng() * Math.PI * 2);
      amplitudes.push(0.05 + rng() * 0.14);
    }
  }

  return {
    count: phases.length,
    transforms: new Float32Array(transforms),
    phases: new Float32Array(phases),
    amplitudes: new Float32Array(amplitudes),
  };
}
