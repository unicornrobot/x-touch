// Sacred Geometry scene: the original scene, ported into the scene-module
// shape. Owns its own param/toggle definitions and animation state; the
// generic Store/UI/MIDI/preset machinery only ever talks to it through the
// scene contract (see scenes/index.js for what that contract is).
import { fadeTrails, clearToBg, compositeScratch, applyFullscreenFx, makeGlitchState, makeShakeState, TAU } from '../post-fx.js';

export const continuousParams = [
  { id: 'A1', layer: 'A', kind: 'encoder', name: 'Rotation Speed', min: -1, max: 1, default: 0.15, group: 'Form' },
  { id: 'A2', layer: 'A', kind: 'encoder', name: 'Symmetry (Petals)', min: 3, max: 24, step: 1, default: 8, group: 'Form' },
  { id: 'A3', layer: 'A', kind: 'encoder', name: 'Ring Count', min: 1, max: 12, step: 1, default: 5, group: 'Form' },
  { id: 'A4', layer: 'A', kind: 'encoder', name: 'Scale', min: 0.3, max: 1.6, default: 0.9, group: 'Form' },
  { id: 'A5', layer: 'A', kind: 'encoder', name: 'Line Width', min: 0.5, max: 6, default: 1.4, group: 'Form' },
  { id: 'A6', layer: 'A', kind: 'encoder', name: 'Recursion Depth', min: 0, max: 4, step: 1, default: 1, group: 'Form' },
  { id: 'A7', layer: 'A', kind: 'encoder', name: 'Distortion', min: 0, max: 1, default: 0, group: 'Form' },
  { id: 'A8', layer: 'A', kind: 'encoder', name: 'Pulse Speed', min: 0, max: 2, default: 0.6, group: 'Form' },
  { id: 'B1', layer: 'B', kind: 'encoder', name: 'Hue', min: 0, max: 360, default: 42, group: 'Color' },
  { id: 'B2', layer: 'B', kind: 'encoder', name: 'Hue Spread', min: 0, max: 180, default: 40, group: 'Color' },
  { id: 'B3', layer: 'B', kind: 'encoder', name: 'Saturation', min: 0, max: 100, default: 80, group: 'Color' },
  { id: 'B4', layer: 'B', kind: 'encoder', name: 'Brightness', min: 10, max: 100, default: 58, group: 'Color' },
  { id: 'B5', layer: 'B', kind: 'encoder', name: 'Glow', min: 0, max: 40, default: 10, group: 'Color' },
  { id: 'B6', layer: 'B', kind: 'encoder', name: 'Trails', min: 0, max: 0.97, default: 0.1, group: 'Color' },
  { id: 'B7', layer: 'B', kind: 'encoder', name: 'Fill Opacity', min: 0, max: 1, default: 0.12, group: 'Color' },
  { id: 'B8', layer: 'B', kind: 'encoder', name: 'Vignette', min: 0, max: 1, default: 0.5, group: 'Color' },
];

export const faderParam = { id: 'FADER', layer: null, kind: 'fader', name: 'Master Zoom', min: 0.4, max: 2.5, default: 1 };

export const toggleParams = [
  { id: 'TA1', layer: 'A', name: 'Flower of Life', group: 'Layers', default: true },
  { id: 'TA2', layer: 'A', name: 'Seed of Life', group: 'Layers', default: false },
  { id: 'TA3', layer: 'A', name: "Metatron's Cube", group: 'Layers', default: false },
  { id: 'TA4', layer: 'A', name: 'Yantra Triangles', group: 'Layers', default: false },
  { id: 'TA5', layer: 'A', name: 'Vesica Piscis Ring', group: 'Layers', default: false },
  { id: 'TA6', layer: 'A', name: 'Outer Polygon / Star', group: 'Layers', default: true },
  { id: 'TA7', layer: 'A', name: 'Golden Spiral', group: 'Layers', default: false },
  { id: 'TA8', layer: 'A', name: 'Particle Field', group: 'Layers', default: false },
  { id: 'TA9', layer: 'A', name: 'Kaleidoscope Mirror', group: 'FX', default: false },
  { id: 'TA10', layer: 'A', name: 'Symmetry Doubling', group: 'FX', default: false },
  { id: 'TA11', layer: 'A', name: 'Invert Colors', group: 'FX', default: false },
  { id: 'TA12', layer: 'A', name: 'Freeze Animation', group: 'FX', default: false },
  { id: 'TA13', layer: 'A', name: 'Reverse Rotation', group: 'FX', default: false },
  { id: 'TA14', layer: 'A', name: 'Background Grid', group: 'FX', default: false },
  { id: 'TA15', layer: 'A', name: 'Strobe', group: 'FX', default: false },
  { id: 'TA16', layer: 'A', name: 'Reset / Clear Trails', group: 'Action', momentary: true },
  { id: 'TB1', layer: 'B', name: 'Sacred Gold', group: 'Palette', radio: 'palette', default: true },
  { id: 'TB2', layer: 'B', name: 'Cosmic Violet', group: 'Palette', radio: 'palette' },
  { id: 'TB3', layer: 'B', name: 'Ocean', group: 'Palette', radio: 'palette' },
  { id: 'TB4', layer: 'B', name: 'Fire', group: 'Palette', radio: 'palette' },
  { id: 'TB5', layer: 'B', name: 'Mono', group: 'Palette', radio: 'palette' },
  { id: 'TB6', layer: 'B', name: 'Rainbow', group: 'Palette', radio: 'palette' },
  { id: 'TB7', layer: 'B', name: 'Neon', group: 'Palette', radio: 'palette' },
  { id: 'TB8', layer: 'B', name: 'Pastel', group: 'Palette', radio: 'palette' },
  { id: 'TB9', layer: 'B', name: 'Chromatic Aberration', group: 'FX', default: false },
  { id: 'TB10', layer: 'B', name: 'Scanlines', group: 'FX', default: false },
  { id: 'TB11', layer: 'B', name: 'Glitch', group: 'FX', default: false },
  { id: 'TB12', layer: 'B', name: 'Bloom', group: 'FX', default: false },
  { id: 'TB13', layer: 'B', name: 'Mirror 4x', group: 'FX', default: false },
  { id: 'TB14', layer: 'B', name: 'Pulse Sync', group: 'FX', default: false },
  { id: 'TB15', layer: 'B', name: 'Auto Hue Cycle', group: 'FX', default: false },
  { id: 'TB16', layer: 'B', name: 'Screen Shake', group: 'FX', default: false },
];

const PHI = 1.6180339887;

// ---- owned animation state (module-singleton; fine since only one scene
// renders at a time) --------------------------------------------------------
let rotation = 0;
let pulsePhase = 0;
let autoHue = 0;
let shakeX = 0, shakeY = 0;
const glitchState = makeGlitchState();
const shakeState = makeShakeState();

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

function colorFor(store, depthFrac, alpha) {
  const v = store.values;
  const paletteId = store.activeRadioMember('palette') || 'TB1';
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
      const r = cellR * ring;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
  }
  return pts;
}

function drawFlowerOfLife(ctx, store, params, time, lineWidth, depthFracBase) {
  const { scale, ringCount, distortion } = params;
  const cellR = 60 * scale;
  const pts = flowerCenters(Math.min(ringCount, 12), cellR);
  ctx.lineWidth = lineWidth;
  pts.forEach((p) => {
    const angle = Math.atan2(p.y, p.x);
    const rad = Math.hypot(p.x, p.y);
    const wr = warp(rad, angle, time, distortion);
    const x = Math.cos(angle) * wr, y = Math.sin(angle) * wr;
    const depthFrac = depthFracBase + (rad / (cellR * (ringCount + 1))) * 0.6;
    ctx.strokeStyle = colorFor(store, depthFrac, 0.85);
    ctx.beginPath();
    ctx.arc(x, y, cellR, 0, TAU);
    ctx.stroke();
  });
}

function drawSeedOfLife(ctx, store, params, time, lineWidth, depthFracBase) {
  const { scale, distortion } = params;
  const cellR = 70 * scale;
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = colorFor(store, depthFracBase, 0.9);
  ctx.beginPath();
  ctx.arc(0, 0, cellR, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const r = warp(cellR, a, time, distortion);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    ctx.strokeStyle = colorFor(store, depthFracBase + 0.08 * i, 0.85);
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

function drawMetatronsCube(ctx, store, params, time, lineWidth, depthFracBase) {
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
    ctx.strokeStyle = colorFor(store, depthFracBase + d * 0.12, 0.8 - d * 0.1);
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
      ctx.fillStyle = colorFor(store, depthFracBase + d * 0.12, 0.9);
      ctx.fill();
    }
  }
}

function drawYantraTriangles(ctx, store, params, time, lineWidth, depthFracBase) {
  const { scale, ringCount } = params;
  const n = Math.min(ringCount, 9);
  ctx.lineWidth = lineWidth;
  for (let i = 0; i < n; i++) {
    const s = scale * (140 - i * 9);
    const upRot = rotation + i * 0.12;
    const downRot = rotation + Math.PI - i * 0.15;
    ctx.strokeStyle = colorFor(store, depthFracBase + i * 0.08, 0.75);
    regularPoints(ctx, 3, s, upRot);
    ctx.stroke();
    ctx.strokeStyle = colorFor(store, depthFracBase + 0.4 + i * 0.08, 0.75);
    regularPoints(ctx, 3, s * 0.92, downRot);
    ctx.stroke();
  }
}

function drawVesicaRing(ctx, store, params, time, lineWidth, depthFracBase) {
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
    ctx.strokeStyle = colorFor(store, depthFracBase + i / symmetry, 0.7);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(tangent) * off, cy + Math.sin(tangent) * off, r, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - Math.cos(tangent) * off, cy - Math.sin(tangent) * off, r, 0, TAU);
    ctx.stroke();
  }
}

function drawOuterPolygon(ctx, store, params, time, lineWidth, depthFracBase) {
  const { scale, symmetry, distortion } = params;
  const Router = 220 * scale;
  const Rinner = Router * 0.78;
  ctx.lineWidth = lineWidth * 1.3;
  ctx.strokeStyle = colorFor(store, depthFracBase, 0.9);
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

function drawGoldenSpiral(ctx, store, params, time, lineWidth, depthFracBase) {
  const { scale, distortion } = params;
  const b = Math.log(PHI) / (Math.PI / 2);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = colorFor(store, depthFracBase + 0.3, 0.85);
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

function drawParticleField(ctx, store, params, time, depthFracBase) {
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
    ctx.fillStyle = colorFor(store, depthFracBase + (i / count) * 0.5, 0.8);
    ctx.fill();
  }
}

function drawScene(ctx, store, params, time, lineWidth, t, depthFracBase) {
  if (t.TA14) drawBackgroundGrid(ctx, 260 * params.scale, time);
  if (t.TA6) drawOuterPolygon(ctx, store, params, time, lineWidth, depthFracBase + 0.0);
  if (t.TA1) drawFlowerOfLife(ctx, store, params, time, lineWidth, depthFracBase + 0.05);
  if (t.TA2) drawSeedOfLife(ctx, store, params, time, lineWidth, depthFracBase + 0.1);
  if (t.TA3) drawMetatronsCube(ctx, store, params, time, lineWidth, depthFracBase + 0.15);
  if (t.TA4) drawYantraTriangles(ctx, store, params, time, lineWidth, depthFracBase + 0.2);
  if (t.TA5) drawVesicaRing(ctx, store, params, time, lineWidth, depthFracBase + 0.25);
  if (t.TA7) drawGoldenSpiral(ctx, store, params, time, lineWidth, depthFracBase + 0.3);
  if (t.TA8) drawParticleField(ctx, store, params, time, depthFracBase + 0.35);
}

// ---- scene contract ---------------------------------------------------

function render({ mainCtx, scratch, scratchCtx, w, h, time, dt, store }) {
  const v = store.values;
  const t = store.toggles;
  const cx = w / 2, cy = h / 2;

  if (!t.TA12) {
    rotation += v.A1 * dt * (t.TA13 ? -1 : 1);
    pulsePhase += v.A8 * dt;
    if (t.TB15) autoHue += dt * 25;
  }

  fadeTrails(mainCtx, w, h, v.B6);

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
    const slices = Math.max(3, Math.round(params.symmetry));
    for (let i = 0; i < slices; i++) {
      scratchCtx.save();
      scratchCtx.rotate((i / slices) * TAU);
      if (i % 2 === 1) scratchCtx.scale(1, -1);
      drawScene(scratchCtx, store, params, time, lineWidth, t, 1 / slices);
      scratchCtx.restore();
    }
  } else {
    drawScene(scratchCtx, store, params, time, lineWidth, t, 0);
    if (t.TA10) {
      scratchCtx.save();
      scratchCtx.rotate(Math.PI / Math.max(3, params.symmetry));
      scratchCtx.globalAlpha = 0.5;
      drawScene(scratchCtx, store, params, time, lineWidth, t, 0.5);
      scratchCtx.restore();
    }
  }

  scratchCtx.restore();

  compositeScratch(mainCtx, scratch, w, h, {
    chromaticAberration: t.TB9 ? 3 + 6 * v.B5 / 40 : 0,
    mirror4x: !!t.TB13,
    bloom: !!t.TB12,
  });

  applyFullscreenFx(mainCtx, w, h, time, glitchState, shakeState, {
    vignette: v.B8,
    scanlines: !!t.TB10,
    glitch: !!t.TB11,
    strobe: !!t.TA15,
    invert: !!t.TA11,
  });
}

function resetTrails(mainCtx, w, h) {
  clearToBg(mainCtx, w, h);
}

function onMomentary(id, { mainCtx, w, h }) {
  if (id === 'TA16') resetTrails(mainCtx, w, h);
}

function statusLabel(store) {
  const id = store.activeRadioMember('palette');
  const def = id && store.toggleDefById(id);
  return def ? def.name : 'Sacred Geometry';
}

export const scene = {
  id: 'sacred-geometry',
  name: 'Sacred Geometry',
  continuousParams,
  faderParam,
  toggleParams,
  render,
  resetTrails,
  onMomentary,
  statusLabel,
};
