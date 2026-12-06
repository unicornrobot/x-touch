// Tree scene: a procedural branching tree. Layer A (Form) shapes the
// branching structure itself; Layer B (Color) keeps the same generic
// "Hue / Hue Spread / Saturation / Brightness / Glow / Trails / Fill
// Opacity / Vignette" convention as the sacred-geometry scene, so the two
// scenes feel like siblings from the same control surface. TB1-8 select a
// season/mood palette (radio group, same pattern as sacred-geometry's
// palette buttons); TB9-16 are the same generic post-FX toggles reused
// via post-fx.js.
import { fadeTrails, clearToBg, compositeScratch, applyFullscreenFx, makeGlitchState, makeShakeState, TAU } from '../post-fx.js';

export const continuousParams = [
  // Layer A encoders -> tree structure
  { id: 'A1', layer: 'A', kind: 'encoder', name: 'Sway Speed', min: -1, max: 1, default: 0.15, group: 'Form' },
  { id: 'A2', layer: 'A', kind: 'encoder', name: 'Branch Spread', min: 10, max: 70, default: 26, group: 'Form' },
  { id: 'A3', layer: 'A', kind: 'encoder', name: 'Branch Levels', min: 2, max: 9, step: 1, default: 6, group: 'Form' },
  { id: 'A4', layer: 'A', kind: 'encoder', name: 'Scale', min: 0.3, max: 1.6, default: 0.95, group: 'Form' },
  { id: 'A5', layer: 'A', kind: 'encoder', name: 'Branch Width', min: 0.5, max: 6, default: 2.4, group: 'Form' },
  { id: 'A6', layer: 'A', kind: 'encoder', name: 'Taper', min: 0.55, max: 0.85, default: 0.72, group: 'Form' },
  { id: 'A7', layer: 'A', kind: 'encoder', name: 'Wiggle', min: 0, max: 1, default: 0.25, group: 'Form' },
  { id: 'A8', layer: 'A', kind: 'encoder', name: 'Branch Count', min: 2, max: 4, step: 1, default: 3, group: 'Form' },
  // Layer B encoders -> Color (same generic shape as sacred-geometry)
  { id: 'B1', layer: 'B', kind: 'encoder', name: 'Hue', min: 0, max: 360, default: 100, group: 'Color' },
  { id: 'B2', layer: 'B', kind: 'encoder', name: 'Hue Spread', min: 0, max: 180, default: 30, group: 'Color' },
  { id: 'B3', layer: 'B', kind: 'encoder', name: 'Saturation', min: 0, max: 100, default: 65, group: 'Color' },
  { id: 'B4', layer: 'B', kind: 'encoder', name: 'Brightness', min: 10, max: 100, default: 45, group: 'Color' },
  { id: 'B5', layer: 'B', kind: 'encoder', name: 'Glow', min: 0, max: 40, default: 6, group: 'Color' },
  { id: 'B6', layer: 'B', kind: 'encoder', name: 'Trails', min: 0, max: 0.97, default: 0, group: 'Color' },
  { id: 'B7', layer: 'B', kind: 'encoder', name: 'Fill Opacity', min: 0, max: 1, default: 0.35, group: 'Color' },
  { id: 'B8', layer: 'B', kind: 'encoder', name: 'Vignette', min: 0, max: 1, default: 0.35, group: 'Color' },
];

export const faderParam = { id: 'FADER', layer: null, kind: 'fader', name: 'Master Zoom', min: 0.4, max: 2.5, default: 1 };

export const toggleParams = [
  { id: 'TA1', layer: 'A', name: 'Leaves', group: 'Layers', default: true },
  { id: 'TA2', layer: 'A', name: 'Blossoms', group: 'Layers', default: false },
  { id: 'TA3', layer: 'A', name: 'Fruit', group: 'Layers', default: false },
  { id: 'TA4', layer: 'A', name: 'Roots', group: 'Layers', default: true },
  { id: 'TA5', layer: 'A', name: 'Grass / Ground', group: 'Layers', default: true },
  { id: 'TA6', layer: 'A', name: 'Sky Gradient', group: 'Layers', default: true },
  { id: 'TA7', layer: 'A', name: 'Falling Leaves', group: 'Layers', default: false },
  { id: 'TA8', layer: 'A', name: 'Fireflies', group: 'Layers', default: false },
  { id: 'TA9', layer: 'A', name: 'Mirror Symmetry', group: 'FX', default: false },
  { id: 'TA10', layer: 'A', name: 'Double Canopy', group: 'FX', default: false },
  { id: 'TA11', layer: 'A', name: 'Invert Colors', group: 'FX', default: false },
  { id: 'TA12', layer: 'A', name: 'Freeze Animation', group: 'FX', default: false },
  { id: 'TA13', layer: 'A', name: 'Night Mode', group: 'FX', default: false },
  { id: 'TA14', layer: 'A', name: 'Growth Rings', group: 'FX', default: false },
  { id: 'TA15', layer: 'A', name: 'Strobe', group: 'FX', default: false },
  { id: 'TA16', layer: 'A', name: 'Reset / Regrow', group: 'Action', momentary: true },
  { id: 'TB1', layer: 'B', name: 'Spring', group: 'Palette', radio: 'palette', default: true },
  { id: 'TB2', layer: 'B', name: 'Summer', group: 'Palette', radio: 'palette' },
  { id: 'TB3', layer: 'B', name: 'Autumn', group: 'Palette', radio: 'palette' },
  { id: 'TB4', layer: 'B', name: 'Winter', group: 'Palette', radio: 'palette' },
  { id: 'TB5', layer: 'B', name: 'Cherry Blossom', group: 'Palette', radio: 'palette' },
  { id: 'TB6', layer: 'B', name: 'Moonlit', group: 'Palette', radio: 'palette' },
  { id: 'TB7', layer: 'B', name: 'Monochrome', group: 'Palette', radio: 'palette' },
  { id: 'TB8', layer: 'B', name: 'Fantasy', group: 'Palette', radio: 'palette' },
  { id: 'TB9', layer: 'B', name: 'Chromatic Aberration', group: 'FX', default: false },
  { id: 'TB10', layer: 'B', name: 'Scanlines', group: 'FX', default: false },
  { id: 'TB11', layer: 'B', name: 'Glitch', group: 'FX', default: false },
  { id: 'TB12', layer: 'B', name: 'Bloom', group: 'FX', default: false },
  { id: 'TB13', layer: 'B', name: 'Mirror 4x', group: 'FX', default: false },
  { id: 'TB14', layer: 'B', name: 'Pulse Sync', group: 'FX', default: false },
  { id: 'TB15', layer: 'B', name: 'Auto Hue Cycle', group: 'FX', default: false },
  { id: 'TB16', layer: 'B', name: 'Screen Shake', group: 'FX', default: false },
];

// ---- owned animation / structure state ------------------------------------
let swayPhase = 0;
let autoHue = 0;
let seed = 20260615;
const glitchState = makeGlitchState();
const shakeState = makeShakeState();

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- seasonal palettes ----------------------------------------------------
// Each season fixes a sky gradient and a bark tone; leaf() still takes the
// live B1-B4 knobs so Hue/Spread/Saturation/Brightness stay meaningful
// inside whatever mood the season sets.
const SEASONS = {
  TB1: { sky: ['#bfe8ff', '#eafff2'], bark: { h: 25, s: 35, b: 30 }, leaf: (h, s, b) => ({ h: 90 + (h / 360) * 60, s: Math.max(55, s), b: clamp(b, 40, 70) }) },
  TB2: { sky: ['#4fa8e0', '#bfe3ff'], bark: { h: 22, s: 40, b: 24 }, leaf: (h, s, b) => ({ h: 95 + (h / 360) * 50, s: Math.max(60, s), b: clamp(b, 30, 55) }) },
  TB3: { sky: ['#ff9d5c', '#ffe3b0'], bark: { h: 20, s: 45, b: 22 }, leaf: (h, s, b) => ({ h: (h / 360) * 50, s: Math.max(65, s), b: clamp(b, 40, 60) }) },
  TB4: { sky: ['#9fb8cc', '#e8f0f5'], bark: { h: 210, s: 10, b: 22 }, leaf: (h, s, b) => ({ h: 200, s: Math.min(s, 15), b: Math.max(85, b) }) },
  TB5: { sky: ['#ffd1e6', '#fff3f8'], bark: { h: 330, s: 15, b: 20 }, leaf: (h, s, b) => ({ h: 330 + (h / 360) * 30, s: Math.max(45, s), b: Math.max(75, b) }) },
  TB6: { sky: ['#0b1636', '#1d3358'], bark: { h: 230, s: 20, b: 12 }, leaf: (h, s, b) => ({ h: 210 + (h / 360) * 40, s: Math.max(30, s), b: clamp(b, 35, 55) }) },
  TB7: { sky: ['#3a3a3a', '#cfcfcf'], bark: { h: 0, s: 0, b: 18 }, leaf: (h, s, b) => ({ h: 0, s: 0, b: clamp(b, 30, 80) }) },
  TB8: { sky: ['#2a0a3d', '#ff5ec0'], bark: { h: 280, s: 35, b: 22 }, leaf: (h, s, b) => ({ h, s, b }) },
};

function activeSeason(store) {
  return SEASONS[store.activeRadioMember('palette')] || SEASONS.TB1;
}

function leafColorFor(store, depthFrac, alpha) {
  const v = store.values;
  const season = activeSeason(store);
  const hue = v.B1 + (store.toggles.TB15 ? autoHue : 0) + depthFrac * v.B2;
  let { h, s, b } = season.leaf(((hue % 360) + 360) % 360, v.B3, v.B4);
  if (store.toggles.TA13) b *= 0.7;
  return `hsla(${h.toFixed(1)}, ${clamp(s, 0, 100).toFixed(0)}%, ${clamp(b, 0, 100).toFixed(0)}%, ${alpha})`;
}

function barkColorFor(store, depthFrac) {
  const v = store.values;
  const season = activeSeason(store);
  const h = ((season.bark.h + v.B1 * 0.05) % 360 + 360) % 360;
  let b = season.bark.b + depthFrac * 18;
  if (store.toggles.TA13) b *= 0.6;
  return `hsla(${h.toFixed(1)}, ${season.bark.s}%, ${clamp(b, 8, 55).toFixed(0)}%, 0.95)`;
}

// ---- background layers ------------------------------------------------

function drawSky(ctx, w, h, store) {
  const season = activeSeason(store);
  const night = store.toggles.TA13;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, night ? '#040714' : season.sky[0]);
  grad.addColorStop(1, night ? '#121a33' : season.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  if (night) {
    const starRng = mulberry32(777);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 80; i++) {
      const x = starRng() * w, y = starRng() * h * 0.7;
      ctx.globalAlpha = 0.3 + starRng() * 0.6;
      ctx.fillRect(x, y, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
  }
}

function drawGrowthRings(ctx, cx, groundY, R) {
  ctx.save();
  ctx.strokeStyle = 'rgba(120,90,60,0.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 6; i++) {
    ctx.beginPath();
    ctx.arc(cx, groundY, (R * i) / 6, Math.PI, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGround(ctx, w, h, store, groundY) {
  const night = store.toggles.TA13;
  ctx.fillStyle = night ? '#060c08' : '#1c3a1a';
  ctx.fillRect(0, groundY, w, h - groundY);
  const rng = mulberry32(555);
  ctx.strokeStyle = night ? 'rgba(90,140,90,0.4)' : 'rgba(120,200,110,0.7)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 120; i++) {
    const x = rng() * w;
    const bh = 6 + rng() * 14;
    const lean = (rng() - 0.5) * 6;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.quadraticCurveTo(x + lean, groundY - bh * 0.6, x + lean * 1.6, groundY - bh);
    ctx.stroke();
  }
}

function drawFallingLeaves(ctx, store, w, h, time) {
  const count = 24;
  for (let i = 0; i < count; i++) {
    const speed = 20 + (i % 5) * 8;
    const y = ((time * speed + i * 53) % (h + 40)) - 20;
    const x = ((i * 97) % w) + Math.sin(time * 0.6 + i) * 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 1.2 + i);
    ctx.fillStyle = leafColorFor(store, (i % 8) / 8, 0.85);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 2.2, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawFireflies(ctx, store, w, h, time) {
  const night = store.toggles.TA13;
  for (let i = 0; i < 18; i++) {
    const baseX = (i * 61) % w;
    const baseY = h * 0.3 + ((i * 37) % (h * 0.4));
    const x = baseX + Math.sin(time * 0.8 + i * 1.3) * 40;
    const y = baseY + Math.cos(time * 0.6 + i * 1.7) * 24;
    ctx.beginPath();
    ctx.arc(x, y, night ? 2.4 : 2, 0, TAU);
    ctx.fillStyle = night ? 'rgba(220,255,140,0.9)' : 'rgba(255,255,255,0.75)';
    ctx.fill();
  }
}

// ---- the tree itself ----------------------------------------------------

function drawFoliageAt(ctx, store, x, y, depthFrac, rng, flags) {
  const v = store.values;
  if (flags.leaves) {
    const clusterSize = 5 + rng() * 4;
    const alpha = Math.min(1, 0.4 + v.B7);
    for (let k = 0; k < 4; k++) {
      const ox = (rng() - 0.5) * 10;
      const oy = (rng() - 0.5) * 10;
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, clusterSize * (0.6 + rng() * 0.4), 0, TAU);
      ctx.fillStyle = leafColorFor(store, depthFrac, alpha);
      ctx.fill();
    }
  }
  if (flags.blossoms && rng() < 0.6) {
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, TAU);
    ctx.fillStyle = 'rgba(255,230,240,0.9)';
    ctx.fill();
  }
  if (flags.fruit && rng() < 0.25) {
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, TAU);
    ctx.fillStyle = 'rgba(210,50,40,0.9)';
    ctx.fill();
  }
}

function drawBranch(ctx, store, rng, x, y, len, angle, width, depth, params, flags) {
  const depthFrac = depth / params.maxDepth;
  const sway = Math.sin(swayPhase * 1.6 + depth * 0.8 + rng() * TAU) * 0.3 * depthFrac;
  const curve = (rng() - 0.5) * params.wiggle;
  const a = angle + sway + curve;
  const x2 = x + Math.cos(a) * len;
  const y2 = y + Math.sin(a) * len;

  ctx.lineWidth = Math.max(0.6, width);
  ctx.strokeStyle = barkColorFor(store, depthFrac);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const nextLen = len * params.taper;
  const nextWidth = width * params.taper;
  if (depth >= params.maxDepth || nextLen < 2.5) {
    drawFoliageAt(ctx, store, x2, y2, Math.min(1, (depth + 1) / params.maxDepth), rng, flags);
    return;
  }
  const n = params.branchCount;
  for (let i = 0; i < n; i++) {
    const spreadFrac = n === 1 ? 0 : i / (n - 1) - 0.5;
    const childAngle = a + spreadFrac * params.spread;
    drawBranch(ctx, store, rng, x2, y2, nextLen, childAngle, nextWidth, depth + 1, params, flags);
  }
}

function drawRoots(ctx, store, rng, x, y, len, angle, width, depth, maxDepth) {
  if (depth > maxDepth || len < 2) return;
  const a = angle + (rng() - 0.5) * 0.5;
  const x2 = x + Math.cos(a) * len;
  const y2 = y + Math.sin(a) * len;
  ctx.lineWidth = Math.max(0.6, width);
  ctx.strokeStyle = barkColorFor(store, 0.1);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  if (depth < maxDepth) {
    drawRoots(ctx, store, rng, x2, y2, len * 0.72, a - 0.5, width * 0.72, depth + 1, maxDepth);
    drawRoots(ctx, store, rng, x2, y2, len * 0.72, a + 0.5, width * 0.72, depth + 1, maxDepth);
  }
}

function drawTreeOnce(ctx, store, params, flags, rng, cx, groundY) {
  drawBranch(ctx, store, rng, cx, groundY, 130 * params.scale, -Math.PI / 2, params.width, 1, params, flags);
  if (flags.roots) drawRoots(ctx, store, rng, cx, groundY, 50 * params.scale, Math.PI / 2 - 0.5, params.width * 0.8, 1, Math.min(3, params.maxDepth));
}

// ---- scene contract ---------------------------------------------------

function render({ mainCtx, scratch, scratchCtx, w, h, time, dt, store }) {
  const v = store.values;
  const t = store.toggles;

  if (!t.TA12) {
    swayPhase += v.A1 * dt;
    if (t.TB15) autoHue += dt * 25;
  }

  fadeTrails(mainCtx, w, h, v.B6);

  scratchCtx.clearRect(0, 0, w, h);
  scratchCtx.save();

  const zoom = v.FADER ?? 1;
  const groundY = h * 0.82;
  const cx = w / 2;

  if (t.TA6) drawSky(scratchCtx, w, h, store);
  if (t.TA14) drawGrowthRings(scratchCtx, cx, groundY, 90 * v.A4 * zoom);
  if (t.TA5) drawGround(scratchCtx, w, h, store, groundY);

  const params = {
    spread: (v.A2 * Math.PI) / 180,
    maxDepth: Math.max(1, Math.round(v.A3)),
    scale: v.A4 * zoom,
    width: v.A5,
    taper: v.A6,
    wiggle: v.A7,
    branchCount: Math.max(2, Math.round(v.A8)),
  };
  const flags = { leaves: !!t.TA1, blossoms: !!t.TA2, fruit: !!t.TA3, roots: !!t.TA4 };

  drawTreeOnce(scratchCtx, store, params, flags, mulberry32(seed), cx, groundY);

  if (t.TA9) {
    scratchCtx.save();
    scratchCtx.translate(2 * cx, 0);
    scratchCtx.scale(-1, 1);
    scratchCtx.globalAlpha = 0.6;
    drawTreeOnce(scratchCtx, store, params, flags, mulberry32(seed), cx, groundY);
    scratchCtx.restore();
  }
  if (t.TA10) {
    scratchCtx.save();
    scratchCtx.globalAlpha = 0.4;
    scratchCtx.translate(50, 0);
    drawTreeOnce(scratchCtx, store, params, flags, mulberry32(seed + 1), cx, groundY);
    scratchCtx.restore();
  }

  if (t.TA7) drawFallingLeaves(scratchCtx, store, w, h, time);
  if (t.TA8) drawFireflies(scratchCtx, store, w, h, time);

  scratchCtx.restore();

  compositeScratch(mainCtx, scratch, w, h, {
    chromaticAberration: t.TB9 ? 3 + (6 * v.B5) / 40 : 0,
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
  if (id === 'TA16') {
    seed = Math.floor(Math.random() * 1e9);
    resetTrails(mainCtx, w, h);
  }
}

function statusLabel(store) {
  const id = store.activeRadioMember('palette');
  const def = id && store.toggleDefById(id);
  return def ? def.name : 'Tree';
}

export const scene = {
  id: 'tree',
  name: 'Tree',
  continuousParams,
  faderParam,
  toggleParams,
  render,
  resetTrails,
  onMomentary,
  statusLabel,
};
