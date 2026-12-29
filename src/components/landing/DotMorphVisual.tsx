"use client";
/**
 * [INPUT]: pure React + HTML5 HiDPI Canvas with zero external dependencies
 * [OUTPUT]: exports DotMorphVisual dotted matrix morphing smoothly between an announcement speaker icon and a human speaking profile icon
 * [POS]: right-hand hero visual on src/app/page.tsx styled in Boikawtha's #3B4888 / #CCD6F1 / #F8F5ED palette
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { useEffect, useRef } from "react";

type ShapeKey = "speaker" | "human";

type SampledDot = {
  x: number; // normalized 0..COLS-1
  y: number; // normalized 0..ROWS-1
  tone: 1 | 2; // 1 = cream (#F8F5ED), 2 = periwinkle (#CCD6F1)
  waveGroup: number; // 0 = body, 1..3 = wave arc index (for subtle ripple pulse)
};

type MorphParticle = {
  fromX: number;
  fromY: number;
  fromTone: 1 | 2;
  fromWave: number;
  fromAlpha: number;
  toX: number;
  toY: number;
  toTone: 1 | 2;
  toWave: number;
  toAlpha: number;
  delay: number;
  swirlX: number;
  swirlY: number;
};

const COLS = 50;
const ROWS = 38;
const HOLD_MS = 1350;
const MORPH_MS = 950;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function drawSpeakerMask(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);

  // Back driver block (tone 2 -> green channel = 0, blue channel = 255)
  ctx.fillStyle = "rgb(0,0,255)";
  ctx.beginPath();
  ctx.roundRect(w * 0.16, h * 0.35, w * 0.135, h * 0.3, w * 0.028);
  ctx.fill();

  // Cone trapezoid (tone 1 -> red channel = 255)
  ctx.fillStyle = "rgb(255,0,0)";
  ctx.beginPath();
  ctx.moveTo(w * 0.28, h * 0.35);
  ctx.lineTo(w * 0.51, h * 0.16);
  ctx.quadraticCurveTo(w * 0.555, h * 0.145, w * 0.555, h * 0.205);
  ctx.lineTo(w * 0.555, h * 0.795);
  ctx.quadraticCurveTo(w * 0.555, h * 0.855, w * 0.51, h * 0.84);
  ctx.lineTo(w * 0.28, h * 0.65);
  ctx.closePath();
  ctx.fill();

  // 2 curved announcement wave arcs (green encodes wave group, blue = tone 2)
  ctx.lineCap = "butt";
  const cx = w * 0.45;
  const cy = h * 0.5;
  const waves = [
    { r: w * 0.215, thickness: w * 0.056, group: 1 },
    { r: w * 0.335, thickness: w * 0.056, group: 2 },
  ];
  for (const arc of waves) {
    ctx.strokeStyle = `rgb(0,${arc.group * 60},255)`;
    ctx.lineWidth = arc.thickness;
    ctx.beginPath();
    ctx.arc(cx, cy, arc.r, -0.74, 0.74);
    ctx.stroke();
  }
}

function drawHumanMask(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);

  // Side-profile human head facing right (tone 1 -> red = 255)
  ctx.fillStyle = "rgb(255,0,0)";
  ctx.beginPath();
  ctx.moveTo(w * 0.165, h * 0.875);
  // Nape / back of neck & rounded cranium
  ctx.bezierCurveTo(w * 0.205, h * 0.76, w * 0.215, h * 0.66, w * 0.185, h * 0.58);
  ctx.bezierCurveTo(w * 0.12, h * 0.46, w * 0.115, h * 0.28, w * 0.22, h * 0.18);
  ctx.bezierCurveTo(w * 0.305, h * 0.105, w * 0.45, h * 0.105, w * 0.535, h * 0.185);
  // Hairline / forehead brow
  ctx.bezierCurveTo(w * 0.58, h * 0.225, w * 0.585, h * 0.295, w * 0.575, h * 0.34);
  // Bridge of nose to tip
  ctx.bezierCurveTo(w * 0.585, h * 0.41, w * 0.64, h * 0.47, w * 0.65, h * 0.52);
  ctx.bezierCurveTo(w * 0.652, h * 0.545, w * 0.625, h * 0.562, w * 0.59, h * 0.568);
  // Upper lip, mouth notch, lower lip
  ctx.bezierCurveTo(w * 0.595, h * 0.595, w * 0.59, h * 0.618, w * 0.565, h * 0.632);
  ctx.bezierCurveTo(w * 0.588, h * 0.652, w * 0.592, h * 0.678, w * 0.578, h * 0.708);
  // Chin & jawline back to neck
  ctx.bezierCurveTo(w * 0.58, h * 0.748, w * 0.555, h * 0.778, w * 0.49, h * 0.78);
  ctx.bezierCurveTo(w * 0.445, h * 0.78, w * 0.44, h * 0.818, w * 0.46, h * 0.875);
  ctx.closePath();
  ctx.fill();

  // 3 speaking wave arcs radiating from the mouth (tone 2 -> blue = 255)
  ctx.lineCap = "round";
  const cx = w * 0.565;
  const cy = h * 0.625;
  const waves = [
    { r: w * 0.125, span: 0.68, thickness: w * 0.036, group: 1 },
    { r: w * 0.215, span: 0.72, thickness: w * 0.036, group: 2 },
    { r: w * 0.305, span: 0.75, thickness: w * 0.036, group: 3 },
  ];
  for (const arc of waves) {
    ctx.strokeStyle = `rgb(0,${arc.group * 60},255)`;
    ctx.lineWidth = arc.thickness;
    ctx.beginPath();
    ctx.arc(cx, cy, arc.r, -arc.span, arc.span);
    ctx.stroke();
  }
}

function sampleShape(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): SampledDot[] {
  const scale = 6;
  const w = COLS * scale;
  const h = ROWS * scale;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const ctx = off.getContext("2d");
  if (!ctx) return [];

  draw(ctx, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const dots: SampledDot[] = [];

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const px = Math.floor((col + 0.5) * scale);
      const py = Math.floor((row + 0.5) * scale);
      const idx = (py * w + px) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (a < 110) continue;

      const tone: 1 | 2 = r >= b ? 1 : 2;
      const waveGroup = g >= 165 ? 3 : g >= 105 ? 2 : g >= 45 ? 1 : 0;
      dots.push({ x: col, y: row, tone, waveGroup });
    }
  }
  return dots;
}

function buildParticles(fromDots: SampledDot[], toDots: SampledDot[]): MorphParticle[] {
  // Sort both sets by y then x so paired dots move cleanly across the matrix like a tide.
  const sortDots = (list: SampledDot[]) =>
    [...list].sort((a, b) => a.y - b.y || a.x - b.x);
  const aSorted = sortDots(fromDots);
  const bSorted = sortDots(toDots);
  const count = Math.max(aSorted.length, bSorted.length);
  const out: MorphParticle[] = [];

  for (let i = 0; i < count; i++) {
    const a = aSorted[i % aSorted.length];
    const b = bSorted[i % bSorted.length];
    const hasA = i < aSorted.length;
    const hasB = i < bSorted.length;

    // Deterministic pseudo-random swirl per dot for organic scatter mid-morph.
    const seed = Math.sin(i * 12.9898 + a.x * 78.233 + b.y * 37.719) * 43758.5453;
    const frac = seed - Math.floor(seed);
    const seed2 = Math.sin(i * 93.989 + b.x * 41.213 + a.y * 19.337) * 24634.6345;
    const frac2 = seed2 - Math.floor(seed2);

    out.push({
      fromX: hasA ? a.x : b.x + (frac - 0.5) * 6,
      fromY: hasA ? a.y : b.y + (frac2 - 0.5) * 5,
      fromTone: hasA ? a.tone : b.tone,
      fromWave: hasA ? a.waveGroup : 0,
      fromAlpha: hasA ? 1 : 0,
      toX: hasB ? b.x : a.x + (frac - 0.5) * 6,
      toY: hasB ? b.y : a.y + (frac2 - 0.5) * 5,
      toTone: hasB ? b.tone : a.tone,
      toWave: hasB ? b.waveGroup : 0,
      toAlpha: hasB ? 1 : 0,
      delay: frac * 0.28,
      swirlX: (frac - 0.5) * 7.5,
      swirlY: (frac2 - 0.5) * 4.5,
    });
  }
  return out;
}

export function DotMorphVisual() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const speakerDots = sampleShape(drawSpeakerMask);
    const humanDots = sampleShape(drawHumanMask);
    const forward = buildParticles(speakerDots, humanDots);
    const backward = buildParticles(humanDots, speakerDots);

    let raf = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(200, rect.width);
      height = Math.max(160, rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let currentShape: ShapeKey = "speaker";
    let isMorphing = false;
    let morphStart = 0;
    let holdStart = performance.now();
    let particles: MorphParticle[] = forward;

    const drawGridAndParticles = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Compute square dot-matrix pitch with even padding filling the card
      const padX = width * 0.065;
      const padY = height * 0.075;
      const availW = width - padX * 2;
      const availH = height - padY * 2;
      const step = Math.min(availW / (COLS - 1), availH / (ROWS - 1));
      const gridW = step * (COLS - 1);
      const gridH = step * (ROWS - 1);
      const originX = (width - gridW) / 2;
      const originY = (height - gridH) / 2;
      const baseRadius = Math.max(1.4, step * 0.255);
      const activeRadius = Math.max(1.7, step * 0.305);

      // Subtle full background dot matrix (matches the crisp reference grid)
      ctx.fillStyle = "rgba(204, 214, 241, 0.18)";
      ctx.beginPath();
      for (let r = 0; r < ROWS; r++) {
        const py = originY + r * step;
        for (let c = 0; c < COLS; c++) {
          const px = originX + c * step;
          ctx.moveTo(px + baseRadius, py);
          ctx.arc(px, py, baseRadius, 0, Math.PI * 2);
        }
      }
      ctx.fill();

      // Advance automatic morph state machine
      if (!reduceMotion && !isMorphing && now - holdStart >= HOLD_MS) {
        const nextShape: ShapeKey = currentShape === "speaker" ? "human" : "speaker";
        particles = currentShape === "speaker" ? forward : backward;
        currentShape = nextShape;
        isMorphing = true;
        morphStart = now;
      }

      const rawMorph = isMorphing ? Math.min(1, (now - morphStart) / MORPH_MS) : 0;
      if (isMorphing && rawMorph >= 1) {
        isMorphing = false;
        holdStart = now;
      }

      const wavePhase = (now / 1000) * 3.1;

      if (!isMorphing) {
        const dots = currentShape === "speaker" ? speakerDots : humanDots;
        for (const d of dots) {
          let alpha = 1;
          if (!reduceMotion && d.waveGroup > 0) {
            const pulse = 0.5 + 0.5 * Math.sin(wavePhase - d.waveGroup * 1.15);
            alpha = 0.58 + 0.42 * pulse;
          }
          const px = originX + d.x * step;
          const py = originY + d.y * step;
          ctx.fillStyle =
            d.tone === 1
              ? `rgba(248, 245, 237, ${alpha})`
              : `rgba(204, 214, 241, ${alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, activeRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        for (const p of particles) {
          const local = Math.max(0, Math.min(1, (rawMorph - p.delay) / (1 - 0.28)));
          const t = easeInOutCubic(local);
          // Arch outward mid-flight so dots visibly scatter & coalesce across the matrix
          const scatter = Math.sin(t * Math.PI);
          const x = p.fromX + (p.toX - p.fromX) * t + p.swirlX * scatter;
          const y = p.fromY + (p.toY - p.fromY) * t + p.swirlY * scatter;
          const alpha = p.fromAlpha + (p.toAlpha - p.fromAlpha) * t;
          if (alpha <= 0.04) continue;

          const tone = t < 0.5 ? p.fromTone : p.toTone;
          const px = originX + x * step;
          const py = originY + y * step;
          const radius = activeRadius * (0.86 + 0.14 * (1 - scatter * 0.4));

          ctx.fillStyle =
            tone === 1
              ? `rgba(248, 245, 237, ${alpha})`
              : `rgba(204, 214, 241, ${alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!reduceMotion) {
        raf = window.requestAnimationFrame(drawGridAndParticles);
      }
    };

    raf = window.requestAnimationFrame(drawGridAndParticles);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-[24px] border border-[#3B4888]/20 bg-[#3B4888] shadow-[0_28px_68px_-30px_rgb(59_72_136_/_0.52)]">
      <div className="relative aspect-[5/4] w-full">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Animated dot-matrix diagram morphing automatically between an announcement speaker icon and a human speaking icon"
          className="block h-full w-full"
        />
      </div>
    </div>
  );
}
