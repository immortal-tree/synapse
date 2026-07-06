'use client';

import { useEffect, useRef } from 'react';

interface MeshLoupeHeroProps {
  imageSrc: string;
  className?: string;
}

/**
 * Full-bleed image with a blurred + computational-mesh cover, and a
 * cursor-tracked magnifying loupe that crops + enlarges a small region
 * of the source image around the pointer.
 *
 * Tuned for a cool-toned, high-contrast macro photo (~1308x736 source).
 * If you swap in a higher-resolution image, raise ZOOM for a sharper loupe.
 */
export default function MeshLoupeHero({ imageSrc, className }: MeshLoupeHeroProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const loupeFrameRef = useRef<HTMLDivElement>(null);
  const crosshairRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const maskCanvas = maskCanvasRef.current;
    const loupeFrame = loupeFrameRef.current;
    const crosshair = crosshairRef.current;
    const tag = tagRef.current;
    if (!stage || !maskCanvas || !loupeFrame || !crosshair || !tag) return;
    const rawCtx = maskCanvas.getContext('2d');
    if (!rawCtx) return;
    const maskCtx: CanvasRenderingContext2D = rawCtx;

    let W = 0, H = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let sourceCanvas: HTMLCanvasElement;
    let coverCanvas: HTMLCanvasElement;
    let sourceReady = false;
    let raf = 0;

    // --- tuned for this photo -------------------------------------
    const CELL_SIZE = 12;   // mesh grid pitch (css px, before dpr scaling)
    const BLUR_AMT = 18;    // backdrop blur radius (css px)
    const LENS_W = 180;     // loupe width (css px)
    const LENS_H = 220;     // loupe height (css px)
    const ZOOM = 1.0;      // conservative given 1308x736 source — raise if you upgrade the source resolution
    const EASE = 0.12;      // 0-1, lower = laggier/smoother follow
    const BRIGHT_CUTOFF = 0.80; // this photo has strong highlight glints — keep them mesh-free
    const DARK_CUTOFF = 0.30;
    const MESH_RGB = '236,240,245'; // cool near-white to match the icy/blue palette
    // ----------------------------------------------------------------

    function buildMesh(ctx: CanvasRenderingContext2D, w: number, h: number, cellSize: number) {
      const cols = Math.ceil(w / cellSize);
      const rows = Math.ceil(h / cellSize);
      const tiny = document.createElement('canvas');
      tiny.width = cols;
      tiny.height = rows;
      const tctx = tiny.getContext('2d')!;
      tctx.drawImage(sourceCanvas, 0, 0, w, h, 0, 0, cols, rows);
      const data = tctx.getImageData(0, 0, cols, rows).data;

      ctx.clearRect(0, 0, w, h);

      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          if ((i + j) % 2 === 0) continue; // checkerboard skip -> woven texture

          const idx = (j * cols + i) * 4;
          const r = data[idx], g = data[idx + 1], b = data[idx + 2];
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (lum > BRIGHT_CUTOFF) continue;

          const cx = i * cellSize, cy = j * cellSize;
          const seed = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
          const jitter = seed - Math.floor(seed);
          const alpha = (0.15 + (1 - lum) * 0.55).toFixed(3);
          ctx.fillStyle = `rgba(${MESH_RGB},${alpha})`;

          if (lum < DARK_CUTOFF) {
            const pad = cellSize * 0.18;
            ctx.fillRect(cx + pad, cy + pad, cellSize - pad * 2, cellSize - pad * 2);
          } else if (jitter > 0.4) {
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cx + cellSize * 0.2, cy + cellSize * 0.8);
            ctx.lineTo(cx + cellSize * 0.8, cy + cellSize * 0.2);
            ctx.stroke();
          } else {
            const pad = cellSize * 0.28;
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 1;
            ctx.strokeRect(cx + pad, cy + pad, cellSize - pad * 2, cellSize - pad * 2);
          }
        }
      }
    }

    function refreshDerivedBuffers() {
      const blurred = document.createElement('canvas');
      blurred.width = W;
      blurred.height = H;
      const bctx = blurred.getContext('2d')!;
      bctx.filter = `blur(${BLUR_AMT * dpr}px)`;
      bctx.drawImage(sourceCanvas, 0, 0);

      const mesh = document.createElement('canvas');
      mesh.width = W;
      mesh.height = H;
      buildMesh(mesh.getContext('2d')!, W, H, CELL_SIZE * dpr);

      coverCanvas = document.createElement('canvas');
      coverCanvas.width = W;
      coverCanvas.height = H;
      const cctx = coverCanvas.getContext('2d')!;
      cctx.drawImage(blurred, 0, 0);
      cctx.drawImage(mesh, 0, 0);

      maskCtx.clearRect(0, 0, W, H);
      maskCtx.drawImage(coverCanvas, 0, 0);
      prevRect = null;
    }

    function buildBuffers(img?: HTMLImageElement) {
      const rect = stage!.getBoundingClientRect();
      W = Math.round(rect.width * dpr);
      H = Math.round(rect.height * dpr);
      maskCanvas!.width = W;
      maskCanvas!.height = H;

      sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = W;
      sourceCanvas.height = H;
      const sctx = sourceCanvas.getContext('2d')!;

      if (img) {
        // cover-fit so the source image isn't stretched/distorted
        const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
        sctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
      sourceReady = !!img;
      if (sourceReady) refreshDerivedBuffers();
    }

    const imgEl = new Image();
    imgEl.crossOrigin = 'anonymous';
    imgEl.onload = () => buildBuffers(imgEl);
    imgEl.src = imageSrc;

    let target: { x: number; y: number } | null = null;
    let current: { x: number; y: number } | null = null;
    let prevRect: { x: number; y: number; w: number; h: number } | null = null;

    function clampRect(cx: number, cy: number, w: number, h: number) {
      let x = cx - w / 2, y = cy - h / 2;
      x = Math.max(0, Math.min(W - w, x));
      y = Math.max(0, Math.min(H - h, y));
      return { x, y, w, h };
    }

    function onMove(e: MouseEvent) {
      const rect = stage!.getBoundingClientRect();
      const x = (e.clientX - rect.left) * dpr;
      const y = (e.clientY - rect.top) * dpr;
      target = { x, y };
      if (!current) current = { x, y };
      loupeFrame!.style.opacity = '1';
      crosshair!.style.opacity = '1';
      // crosshair tracks the raw cursor instantly (no easing) —
      // the loupe itself drags behind it with inertia.
      crosshair!.style.left = e.clientX - rect.left + 'px';
      crosshair!.style.top = e.clientY - rect.top + 'px';
    }
    function onLeave() {
      target = null;
      loupeFrame!.style.opacity = '0';
      crosshair!.style.opacity = '0';
    }

    stage.addEventListener('mousemove', onMove);
    stage.addEventListener('mouseleave', onLeave);

    function tick() {
      raf = requestAnimationFrame(tick);
      if (!sourceReady) return;
      const lensW = LENS_W * dpr, lensH = LENS_H * dpr;

      if (target && current) {
        current.x += (target.x - current.x) * EASE;
        current.y += (target.y - current.y) * EASE;
        const rect = clampRect(current.x, current.y, lensW, lensH);

        if (prevRect) {
          maskCtx.drawImage(
            coverCanvas,
            prevRect.x, prevRect.y, prevRect.w, prevRect.h,
            prevRect.x, prevRect.y, prevRect.w, prevRect.h
          );
        }
        const srcW = rect.w / ZOOM, srcH = rect.h / ZOOM;
        const srcX = Math.max(0, Math.min(W - srcW, current.x - srcW / 2));
        const srcY = Math.max(0, Math.min(H - srcH, current.y - srcH / 2));
        maskCtx.drawImage(sourceCanvas, srcX, srcY, srcW, srcH, rect.x, rect.y, rect.w, rect.h);
        prevRect = rect;

        loupeFrame!.style.left = rect.x / dpr + 'px';
        loupeFrame!.style.top = rect.y / dpr + 'px';
        loupeFrame!.style.width = rect.w / dpr + 'px';
        loupeFrame!.style.height = rect.h / dpr + 'px';

        // Calculate dynamic coordinates based on loupe center position
        const centerX = rect.x + rect.w / 2;
        const centerY = rect.y + rect.h / 2;
        const lat = (42.1500 + (H > 0 ? (1 - centerY / H) : 0.5) * 0.0200).toFixed(4);
        const lng = (83.0300 + (W > 0 ? (centerX / W) : 0.5) * 0.0300).toFixed(4);
        tag!.innerText = `${lat}°N, ${lng}°W`;
      } else if (prevRect) {
        maskCtx.drawImage(
          coverCanvas,
          prevRect.x, prevRect.y, prevRect.w, prevRect.h,
          prevRect.x, prevRect.y, prevRect.w, prevRect.h
        );
        prevRect = null;
        current = null;
      }
    }
    raf = requestAnimationFrame(tick);

    let resizeTimer: ReturnType<typeof setTimeout>;
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => buildBuffers(imgEl), 150);
    }
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      stage.removeEventListener('mousemove', onMove);
      stage.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('resize', onResize);
      clearTimeout(resizeTimer);
    };
  }, [imageSrc]);

  return (
    <div
      ref={stageRef}
      className={`relative w-full aspect-video overflow-hidden rounded-lg bg-black cursor-none ${className ?? ''}`}
    >
      <canvas ref={maskCanvasRef} className="absolute inset-0 block h-full w-full" />
      <div
        ref={loupeFrameRef}
        className="pointer-events-none absolute z-10 border border-white/70 opacity-0 shadow-lg transition-opacity duration-150"
      >
        <span
          ref={tagRef}
          className="absolute bottom-full left-0 mb-2 whitespace-nowrap text-xs tracking-wide text-white/90 tabular-nums"
        >
          42.1604°N
        </span>
      </div>
      <div
        ref={crosshairRef}
        className="pointer-events-none absolute z-20 h-4 w-4 -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity duration-100"
      >
        {/* Vertical Line */}
        <div className="absolute left-1/2 top-0 h-full w-[1px] -translate-x-1/2 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.6)]" />
        {/* Horizontal Line */}
        <div className="absolute top-1/2 left-0 w-full h-[1px] -translate-y-1/2 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.6)]" />
      </div>
    </div>
  );
}
