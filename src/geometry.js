// Sacred-geometry canvas renderer. Reads live values straight from the
// store every frame; app.js just calls renderFrame() inside rAF.
import { store } from './state.js';

const PHI = 1.6180339887;
const TAU = Math.PI * 2;

let scratch = null, scratchCtx = null;
let rotation = 0;
let pulsePhase = 0;
let autoHue = 0;
let glitchUntil = 0, glitchBands = [];
let nextGlitchAt = 0;
let strobeFlash = 0;
let shakeX = 0, shakeY = 0;

export function initGeometry() {
  scratch = document.createElement('canvas');
  scratchCtx = scratch.getContext('2d');
}

export function resizeGeometry(w, h) {
  scratch.width = w;
  scratch.height = h;
}

// ---- palettes -----------------------------------------------------------

const PALETTES = {
  TB1: (h, s, b) => ({ h: 30 + (h / 360) * 40, s: Math.max(55, s), b: clamp(b, 30, 72) }), // Sacred Gold
  TB2: (h, s, b) => ({ h: 255 + (h / 360) * 70, s: Math.max(45, s), b }), // Cosmic Violet
  TB3: (h, s, b) => ({ h: 178 + (h / 360) * 65, s: Math.max(45, s), b }), // Ocean
  TB4: (h, s, b) => ({ h: (h / 360) * 45, s: Math.max(70, s), b: clamp(b, 40, 65) }), // Fire
  TB5: (h, s, b) => ({ h: 0, s: Math.min(s, 12), b }), // Mono
  TB6: (h, s, b) => ({ h, s, b }), // Rainbow (unrestricted)
  TB7: (h, s, b) => ({ h, s: 100, b: Math.max(55, b) }), // Neon
  TB8: (h, s, b) => ({ h, s: Math.min(s, 45), b: Math.max(78, b) }), // Pastel
};

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function colorFor(depthFrac, alpha) {
  const v = store.values;
  const paletteId = store.activePalette();
  const hueSpread = v.B2;
  let hue = v.B1 + (store.toggles.TB15 ? autoHue : 0) + depthFrac * hueSpread;
  let { h, s, b } = (PALETTES[paletteId] || PALETTES.TB1)(((hue % 360) + 360) % 360, v.B3, v.B4);
  return `hsla(${h.toFixed(1)}, ${clamp(s, 0, 100).toFixed(0)}%, ${clamp(b, 0, 100).toFixed(0)}%, ${alpha})`;
}

// ---- small math helpers ---------------------------------------------------

function warp(radius, angle, time, amount) {
  if (amount <= 0) return radius;
  const n = Math.sin(angle * 3 + time * 0.7) + 0.5 * Math.sin(angle * 5 - time * 1.3);
  return radius * (1 + amount * 0.22 * n);
}

function regularPoints(ctx, n, r, rotOffset) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = rotOffset + (i / n) * TAU;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
}

// ---- layer drawers (all operate in a space centered at origin, unit-ish scale) --

function drawBackgroundGrid(ctx, R, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 6; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, (R * i) / 6, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    ctx.stroke();
  }
  ctx.restore();
}

function flowerCenters(ringCount, cellR) {
  const pts = [{ x: 0, y: 0 }];
  for (let ring = 1; ring <= ringCount; ring++) {
    const count = 6 * ring;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      // hex-ish lattice: radius grows linearly with ring, angle packs 6*ring points
      const r = cellR * ring;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
  }
  return pts;
}

function drawFlowerOfLife(ctx, params, time, lineWidth, depthFracBase) {
  const { scale, ringCount, distortion } = params;
  const cellR = 60 * scale;
  const pts = flowerCenters(Math.min(ringCount, 12), cellR);
  ctx.lineWidth = lineWidth;
  pts.forEach((p, i) => {
    const angle = Math.atan2(p.y, p.x);
    const rad = Math.hypot(p.x, p.y);
    const wr = warp(rad, angle, time, distortion);
    const x = Math.cos(angle) * wr, y = Math.sin(angle) * wr;
    const depthFrac = depthFracBase + (rad / (cellR * (ringCount + 1))) * 0.6;
    ctx.strokeStyle = colorFor(depthFrac, 0.85);
    ctx.beginPath();
    ctx.arc(x, y, cellR, 0, TAU);
    ctx.stroke();
  });
}

function drawSeedOfLife(ctx, params, time, lineWidth, depthFracBase) {
  const { scale, distortion } = params;
  const cellR = 70 * scale;
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = colorFor(depthFracBase, 0.9);
  ctx.beginPath();
  ctx.arc(0, 0, cellR, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const r = warp(cellR, a, time, distortion);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    ctx.strokeStyle = colorFor(depthFracBase + 0.08 * i, 0.85);
    ctx.beginPath();
    ctx.arc(x, y, cellR, 0, TAU);
    ctx.stroke();
  }
}

function metatronPoints(scale) {
  const r1 = 55 * scale;
  const pts = [{ x: 0, y: 0 }];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    pts.push({ x: Math.cos(a) * r1, y: Math.sin(a) * r1 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    pts.push({ x: Math.cos(a) * r1 * Math.sqrt(3), y: Math.sin(a) * r1 * Math.sqrt(3) });
  }
  return pts;
}

function drawMetatronsCube(ctx, params, time, lineWidth, depthFracBase) {
  const { scale, recursionDepth, distortion } = params;
  const depth = Math.max(0, Math.round(recursionDepth));
  for (let d = 0; d <= depth; d++) {
    const s = scale * (1 - d * 0.22);
    if (s <= 0.05) continue;
    const pts = metatronPoints(s).map((p) => {
      const a = Math.atan2(p.y, p.x), r = Math.hypot(p.x, p.y);
      const wr = warp(r, a, time + d, distortion);
      return { x: Math.cos(a) * wr, y: Math.sin(a) * wr };
    });
    ctx.lineWidth = lineWidth * (1 - d * 0.15);
    ctx.strokeStyle = colorFor(depthFracBase + d * 0.12, 0.8 - d * 0.1);
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[j].x, pts[j].y);
        ctx.stroke();
      }
    }
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, TAU);
      ctx.fillStyle = colorFor(depthFracBase + d * 0.12, 0.9);
      ctx.fill();
    }
  }
}

function drawYantraTriangles(ctx, params, time, lineWidth, depthFracBase) {
  const { scale, ringCount } = params;
  const n = Math.min(ringCount, 9);
  ctx.lineWidth = lineWidth;
  for (let i = 0; i < n; i++) {
    const s = scale * (140 - i * 9);
    const upRot = rotation + i * 0.12;
    const downRot = rotation + Math.PI - i * 0.15;
    ctx.strokeStyle = colorFor(depthFracBase + i * 0.08, 0.75);
    regularPoints(ctx, 3, s, upRot);
    ctx.stroke();
    ctx.strokeStyle = colorFor(depthFracBase + 0.4 + i * 0.08, 0.75);
    regularPoints(ctx, 3, s * 0.92, downRot);
    ctx.stroke();
  }
}

function drawVesicaRing(ctx, params, time, lineWidth, depthFracBase) {
  const { scale, symmetry, distortion } = params;
  const R = 150 * scale;
  const r = 40 * scale;
  ctx.lineWidth = lineWidth;
  for (let i = 0; i < symmetry; i++) {
    const a = (i / symmetry) * TAU + rotation * 0.3;
    const rr = warp(R, a, time, distortion);
    const cx = Math.cos(a) * rr, cy = Math.sin(a) * rr;
    const tangent = a + Math.PI / 2;
    const off = r * 0.5;
    ctx.strokeStyle = colorFor(depthFracBase + i / symmetry, 0.7);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(tangent) * off, cy + Math.sin(tangent) * off, r, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - Math.cos(tangent) * off, cy - Math.sin(tangent) * off, r, 0, TAU);
    ctx.stroke();
  }
}

function drawOuterPolygon(ctx, params, time, lineWidth, depthFracBase) {
  const { scale, symmetry, distortion } = params;
  const Router = 220 * scale;
  const Rinner = Router * 0.78;
  ctx.lineWidth = lineWidth * 1.3;
  ctx.strokeStyle = colorFor(depthFracBase, 0.9);
  ctx.beginPath();
  const n = symmetry;
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * TAU + rotation;
    const r = warp(i % 2 === 0 ? Router : Rinner, a, time, distortion);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawGoldenSpiral(ctx, params, time, lineWidth, depthFracBase) {
  const { scale, distortion } = params;
  const b = Math.log(PHI) / (Math.PI / 2);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = colorFor(depthFracBase + 0.3, 0.85);
  ctx.beginPath();
  const turns = 3.5;
  const steps = 240;
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * turns * TAU;
    let r = 4 * scale * Math.exp(b * theta);
    r = Math.min(r, 400);
    const a = theta + rotation;
    const wr = warp(r, a, time, distortion * 0.3);
    const x = Math.cos(a) * wr, y = Math.sin(a) * wr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawParticleField(ctx, params, time, depthFracBase) {
  const { scale, symmetry, ringCount, distortion, pulseSpeed } = params;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const count = 40 + symmetry * ringCount;
  for (let i = 0; i < count; i++) {
    const a = i * golden + rotation;
    let r = 6 * scale * Math.sqrt(i);
    r = warp(r, a, time, distortion * 0.5);
    const pulse = 1 + 0.4 * Math.sin(pulsePhase * 2 + i * 0.3);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    const size = Math.max(0.6, 2.2 * pulse);
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fillStyle = colorFor(depthFracBase + (i / count) * 0.5, 0.8);
    ctx.fill();
  }
}

// ---- post effects ---------------------------------------------------------

function applyChromaticAberration(mainCtx, w, h, offset) {
  mainCtx.save();
  mainCtx.globalCompositeOperation = 'lighter';
  mainCtx.globalAlpha = 0.5;
  mainCtx.drawImage(scratch, -offset, 0);
  mainCtx.drawImage(scratch, offset, 0);
  mainCtx.restore();
}

function applyBloom(mainCtx, w, h) {
  mainCtx.save();
  mainCtx.filter = 'blur(10px)';
  mainCtx.globalAlpha = 0.55;
  mainCtx.globalCompositeOperation = 'lighter';
  mainCtx.drawImage(scratch, 0, 0);
  mainCtx.filter = 'none';
  mainCtx.restore();
}

function applyMirror4x(mainCtx, w, h) {
  const qw = w / 2, qh = h / 2;
  mainCtx.save();
  mainCtx.globalCompositeOperation = 'lighter';
  mainCtx.globalAlpha = 0.9;
  // top-left normal
  mainCtx.drawImage(scratch, 0, 0, qw, qh, 0, 0, qw, qh);
  // top-right flipped horizontally
  mainCtx.save();
  mainCtx.translate(w, 0); mainCtx.scale(-1, 1);
  mainCtx.drawImage(scratch, 0, 0, qw, qh, 0, 0, qw, qh);
  mainCtx.restore();
  // bottom-left flipped vertically
  mainCtx.save();
  mainCtx.translate(0, h); mainCtx.scale(1, -1);
  mainCtx.drawImage(scratch, 0, 0, qw, qh, 0, 0, qw, qh);
  mainCtx.restore();
  // bottom-right flipped both
  mainCtx.save();
  mainCtx.translate(w, h); mainCtx.scale(-1, -1);
  mainCtx.drawImage(scratch, 0, 0, qw, qh, 0, 0, qw, qh);
  mainCtx.restore();
  mainCtx.restore();
}

function applyScanlines(mainCtx, w, h) {
  mainCtx.save();
  mainCtx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < h; y += 3) mainCtx.fillRect(0, y, w, 1);
  mainCtx.restore();
}

function applyGlitch(mainCtx, w, h, time) {
  if (time > nextGlitchAt) {
    glitchUntil = time + 90 + Math.random() * 160;
    nextGlitchAt = time + 600 + Math.random() * 1400;
    glitchBands = [];
    const bands = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < bands; i++) {
      glitchBands.push({
        y: Math.random() * h,
        hgt: 6 + Math.random() * 28,
        dx: (Math.random() - 0.5) * 60,
      });
    }
  }
  if (time < glitchUntil) {
    for (const band of glitchBands) {
      mainCtx.drawImage(mainCtx.canvas, 0, band.y, w, band.hgt, band.dx, band.y, w, band.hgt);
    }
  }
}

// ---- main entry ------------------------------------------------------------

export function renderFrame(mainCtx, w, h, time, dt) {
  const v = store.values;
  const t = store.toggles;
  const cx = w / 2, cy = h / 2;

  if (!t.TA12) {
    rotation += v.A1 * dt * (t.TA13 ? -1 : 1);
    pulsePhase += v.A8 * dt;
    if (t.TB15) autoHue += dt * 25;
  }

  // --- 1. trails/persistence fade on the main (visible, accumulating) canvas
  const trails = v.B6;
  mainCtx.save();
  mainCtx.globalCompositeOperation = 'source-over';
  mainCtx.fillStyle = `rgba(6,4,14,${(1 - trails).toFixed(3)})`;
  mainCtx.fillRect(0, 0, w, h);
  mainCtx.restore();

  // --- 2. draw the crisp scene into the offscreen scratch canvas (cleared each frame)
  scratchCtx.clearRect(0, 0, w, h);
  scratchCtx.save();

  if (t.TB16) { shakeX = (Math.random() - 0.5) * 14; shakeY = (Math.random() - 0.5) * 14; }
  else { shakeX = 0; shakeY = 0; }

  const zoom = v.FADER ?? 1;
  const params = {
    scale: v.A4 * zoom,
    ringCount: v.A3,
    symmetry: Math.round(v.A2),
    distortion: v.A7,
    recursionDepth: v.A6,
    pulseSpeed: v.A8,
  };
  const lineWidth = v.A5;
  const pulse = 1 + 0.06 * Math.sin(pulsePhase * 2);

  scratchCtx.translate(cx + shakeX, cy + shakeY);
  scratchCtx.scale(pulse, pulse);

  if (t.TA9) {
    // Kaleidoscope mirror: draw the content repeated across `symmetry` mirrored wedges
    const slices = Math.max(3, Math.round(params.symmetry));
    for (let i = 0; i < slices; i++) {
      scratchCtx.save();
      scratchCtx.rotate((i / slices) * TAU);
      if (i % 2 === 1) scratchCtx.scale(1, -1);
      drawScene(scratchCtx, params, time, lineWidth, t, 1 / slices);
      scratchCtx.restore();
    }
  } else {
    drawScene(scratchCtx, params, time, lineWidth, t, 0);
    if (t.TA10) {
      scratchCtx.save();
      scratchCtx.rotate(Math.PI / Math.max(3, params.symmetry));
      scratchCtx.globalAlpha = 0.5;
      drawScene(scratchCtx, params, time, lineWidth, t, 0.5);
      scratchCtx.restore();
    }
  }

  scratchCtx.restore();

  // --- 3. composite scratch -> main, with chosen FX
  if (t.TB9) applyChromaticAberration(mainCtx, w, h, 3 + 6 * v.B5 / 40);
  else if (t.TB13) applyMirror4x(mainCtx, w, h);
  else {
    mainCtx.save();
    mainCtx.globalCompositeOperation = 'lighter';
    mainCtx.drawImage(scratch, 0, 0);
    mainCtx.restore();
  }
  if (t.TB12) applyBloom(mainCtx, w, h);

  // --- 4. full-canvas post FX on the main buffer
  drawVignette(mainCtx, w, h, v.B8);
  if (t.TB10) applyScanlines(mainCtx, w, h);
  if (t.TB11) applyGlitch(mainCtx, w, h, time);

  if (t.TA15) {
    strobeFlash = Math.random() < 0.06 ? 1 : strobeFlash * 0.7;
    if (strobeFlash > 0.05) {
      mainCtx.save();
      mainCtx.globalAlpha = strobeFlash * 0.8;
      mainCtx.fillStyle = '#fff';
      mainCtx.fillRect(0, 0, w, h);
      mainCtx.restore();
    }
  }

  mainCtx.save();
  mainCtx.globalCompositeOperation = 'difference';
  if (t.TA11) {
    mainCtx.fillStyle = '#fff';
    mainCtx.fillRect(0, 0, w, h);
  }
  mainCtx.restore();
}

function drawScene(ctx, params, time, lineWidth, t, depthFracBase) {
  if (t.TA14) drawBackgroundGrid(ctx, 260 * params.scale, time);
  if (t.TA6) drawOuterPolygon(ctx, params, time, lineWidth, depthFracBase + 0.0);
  if (t.TA1) drawFlowerOfLife(ctx, params, time, lineWidth, depthFracBase + 0.05);
  if (t.TA2) drawSeedOfLife(ctx, params, time, lineWidth, depthFracBase + 0.1);
  if (t.TA3) drawMetatronsCube(ctx, params, time, lineWidth, depthFracBase + 0.15);
  if (t.TA4) drawYantraTriangles(ctx, params, time, lineWidth, depthFracBase + 0.2);
  if (t.TA5) drawVesicaRing(ctx, params, time, lineWidth, depthFracBase + 0.25);
  if (t.TA7) drawGoldenSpiral(ctx, params, time, lineWidth, depthFracBase + 0.3);
  if (t.TA8) drawParticleField(ctx, params, time, depthFracBase + 0.35);
}

function drawVignette(ctx, w, h, amount) {
  if (amount <= 0) return;
  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.7);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${amount})`);
  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function resetTrails(mainCtx, w, h) {
  mainCtx.save();
  mainCtx.fillStyle = '#06040e';
  mainCtx.fillRect(0, 0, w, h);
  mainCtx.restore();
}
