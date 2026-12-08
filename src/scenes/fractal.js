// Fractal Explorer scene: a live Mandelbrot/Julia renderer. Layer A drives
// the fractal math itself (zoom, iterations, exponent, Julia blend, pan,
// Julia seed); Layer B keeps the same generic Color convention as the
// other scenes. The fader is a literal zoom knob - turning it (or letting
// A1's auto-zoom run) actually zooms into the fractal.
//
// This is a CPU raster renderer (no WebGL), so it's computed at a reduced
// internal resolution and scaled up - full-resolution per-pixel iteration
// in plain JS can't hit 60fps. The default exponent (2) uses a fast
// direct-multiplication inner loop with no transcendental calls; any other
// exponent falls back to a polar-form loop (pow/atan2/sin/cos per
// iteration) which is correspondingly slower - a deliberate tradeoff, not
// an oversight.
import { fadeTrails, clearToBg, compositeScratch, applyFullscreenFx, makeGlitchState, makeShakeState } from '../post-fx.js';

export const continuousParams = [
  { id: 'A1', layer: 'A', kind: 'encoder', name: 'Zoom Speed', min: -1, max: 1, default: 0.08, group: 'Form' },
  { id: 'A2', layer: 'A', kind: 'encoder', name: 'Iterations', min: 20, max: 300, step: 1, default: 90, group: 'Form' },
  { id: 'A3', layer: 'A', kind: 'encoder', name: 'Power', min: 2, max: 6, default: 2, group: 'Form' },
  { id: 'A4', layer: 'A', kind: 'encoder', name: 'Julia Blend', min: 0, max: 1, default: 0, group: 'Form' },
  { id: 'A5', layer: 'A', kind: 'encoder', name: 'Pan Speed X', min: -1, max: 1, default: 0, group: 'Form' },
  { id: 'A6', layer: 'A', kind: 'encoder', name: 'Pan Speed Y', min: -1, max: 1, default: 0, group: 'Form' },
  { id: 'A7', layer: 'A', kind: 'encoder', name: 'Julia Seed Re', min: -2, max: 2, default: -0.4, group: 'Form' },
  { id: 'A8', layer: 'A', kind: 'encoder', name: 'Julia Seed Im', min: -2, max: 2, default: 0.6, group: 'Form' },
  { id: 'B1', layer: 'B', kind: 'encoder', name: 'Hue', min: 0, max: 360, default: 210, group: 'Color' },
  { id: 'B2', layer: 'B', kind: 'encoder', name: 'Hue Spread', min: 0, max: 720, default: 360, group: 'Color' },
  { id: 'B3', layer: 'B', kind: 'encoder', name: 'Saturation', min: 0, max: 100, default: 80, group: 'Color' },
  { id: 'B4', layer: 'B', kind: 'encoder', name: 'Brightness', min: 10, max: 100, default: 60, group: 'Color' },
  { id: 'B5', layer: 'B', kind: 'encoder', name: 'Glow', min: 0, max: 40, default: 8, group: 'Color' },
  { id: 'B6', layer: 'B', kind: 'encoder', name: 'Trails', min: 0, max: 0.97, default: 0, group: 'Color' },
  { id: 'B7', layer: 'B', kind: 'encoder', name: 'Band Width', min: 1, max: 60, default: 10, group: 'Color' },
  { id: 'B8', layer: 'B', kind: 'encoder', name: 'Vignette', min: 0, max: 1, default: 0.35, group: 'Color' },
];

export const faderParam = { id: 'FADER', layer: null, kind: 'fader', name: 'Master Zoom', min: 0.2, max: 50, default: 1 };

export const toggleParams = [
  { id: 'TA1', layer: 'A', name: 'Smooth Coloring', group: 'Layers', default: true },
  { id: 'TA2', layer: 'A', name: 'Orbit Trap Coloring', group: 'Layers', default: false },
  { id: 'TA3', layer: 'A', name: 'Burning Ship', group: 'Layers', default: false },
  { id: 'TA4', layer: 'A', name: 'Tricorn / Mandelbar', group: 'Layers', default: false },
  { id: 'TA5', layer: 'A', name: 'Crosshair', group: 'Layers', default: false },
  { id: 'TA6', layer: 'A', name: 'Edge Glow', group: 'Layers', default: false },
  { id: 'TA7', layer: 'A', name: 'Color by Angle', group: 'Layers', default: false },
  { id: 'TA8', layer: 'A', name: 'Stripe Shading', group: 'Layers', default: false },
  { id: 'TA9', layer: 'A', name: 'Mirror Y', group: 'FX', default: false },
  { id: 'TA10', layer: 'A', name: 'Mirror X', group: 'FX', default: false },
  { id: 'TA11', layer: 'A', name: 'Invert Colors', group: 'FX', default: false },
  { id: 'TA12', layer: 'A', name: 'Freeze Animation', group: 'FX', default: false },
  { id: 'TA13', layer: 'A', name: 'Reverse Zoom', group: 'FX', default: false },
  { id: 'TA14', layer: 'A', name: 'Show Axes', group: 'FX', default: false },
  { id: 'TA15', layer: 'A', name: 'Strobe', group: 'FX', default: false },
  { id: 'TA16', layer: 'A', name: 'Reset View', group: 'Action', momentary: true },
  { id: 'TB1', layer: 'B', name: 'Classic', group: 'Palette', radio: 'palette', default: true },
  { id: 'TB2', layer: 'B', name: 'Fire', group: 'Palette', radio: 'palette' },
  { id: 'TB3', layer: 'B', name: 'Electric', group: 'Palette', radio: 'palette' },
  { id: 'TB4', layer: 'B', name: 'Grayscale', group: 'Palette', radio: 'palette' },
  { id: 'TB5', layer: 'B', name: 'Psychedelic', group: 'Palette', radio: 'palette' },
  { id: 'TB6', layer: 'B', name: 'Ocean', group: 'Palette', radio: 'palette' },
  { id: 'TB7', layer: 'B', name: 'Candy', group: 'Palette', radio: 'palette' },
  { id: 'TB8', layer: 'B', name: 'Inferno', group: 'Palette', radio: 'palette' },
  { id: 'TB9', layer: 'B', name: 'Chromatic Aberration', group: 'FX', default: false },
  { id: 'TB10', layer: 'B', name: 'Scanlines', group: 'FX', default: false },
  { id: 'TB11', layer: 'B', name: 'Glitch', group: 'FX', default: false },
  { id: 'TB12', layer: 'B', name: 'Bloom', group: 'FX', default: false },
  { id: 'TB13', layer: 'B', name: 'Mirror 4x', group: 'FX', default: false },
  { id: 'TB14', layer: 'B', name: 'Pulse Sync', group: 'FX', default: false },
  { id: 'TB15', layer: 'B', name: 'Auto Hue Cycle', group: 'FX', default: false },
  { id: 'TB16', layer: 'B', name: 'Screen Shake', group: 'FX', default: false },
];

// ---- owned animation state --------------------------------------------
let zoomPhase = 0;
let panAccumX = -0.5;
let panAccumY = 0;
const glitchState = makeGlitchState();
const shakeState = makeShakeState();

// "Lost in the void" detection: true whenever the current frame is a
// single solid regime (all interior, or all exterior - no fractal
// boundary in view at all), which is exactly what "zoomed/panned into
// blank space" looks like. Surfaced in the HUD immediately, and
// auto-recovers after a few continuous seconds of it (unless frozen,
// since that's the user deliberately holding still on a view).
let isLost = false;
let lostSince = null;

// ---- low-res offscreen buffer (see file header for why) ----------------
let buf = null, bufCtx = null, bw = 0, bh = 0, imgData = null;

function ensureBuffer(w, h) {
  const targetW = Math.max(160, Math.min(560, Math.round(w / 2.6)));
  const targetH = Math.max(90, Math.round((targetW * h) / w));
  if (buf && bw === targetW && bh === targetH) return;
  bw = targetW; bh = targetH;
  buf = document.createElement('canvas');
  buf.width = bw; buf.height = bh;
  bufCtx = buf.getContext('2d');
  imgData = bufCtx.createImageData(bw, bh);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Each palette reshapes the raw combined hue (B1 + t*B2) the same way the
// other scenes' palettes reshape theirs.
const PALETTES = {
  TB1: (h, s, b) => ({ h: 200 + (h / 360) * 160, s: Math.max(50, s), b }), // Classic: blue -> magenta
  TB2: (h, s, b) => ({ h: (h / 360) * 50, s: Math.max(75, s), b: clamp(b, 20, 85) }), // Fire
  TB3: (h, s, b) => ({ h: 180 + (h / 360) * 140, s: Math.max(70, s), b: Math.max(55, b) }), // Electric
  TB4: (h, s, b) => ({ h: 0, s: 0, b }), // Grayscale
  TB5: (h, s, b) => ({ h, s: Math.max(85, s), b: Math.max(55, b) }), // Psychedelic (unrestricted)
  TB6: (h, s, b) => ({ h: 170 + (h / 360) * 60, s: Math.max(55, s), b }), // Ocean
  TB7: (h, s, b) => ({ h, s: Math.min(s, 45), b: Math.max(75, b) }), // Candy
  TB8: (h, s, b) => ({ h: 270 + (h / 360) * 90, s: Math.max(60, s), b: clamp(b, 10, 80) }), // Inferno
};

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 100) / 100;
  l = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0, g1 = 0, b1 = 0;
  if (hp < 1) { r1 = c; g1 = x; }
  else if (hp < 2) { r1 = x; g1 = c; }
  else if (hp < 3) { g1 = c; b1 = x; }
  else if (hp < 4) { g1 = x; b1 = c; }
  else if (hp < 5) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  const m = l - c / 2;
  return { r: Math.round((r1 + m) * 255), g: Math.round((g1 + m) * 255), b: Math.round((b1 + m) * 255) };
}

const ESCAPE_R2 = 64; // bailout radius^2 (radius 8 - generous, for cleaner smooth coloring)
const STRIPE_FREQ = 6;

function render({ mainCtx, scratch, scratchCtx, w, h, time, dt, store }) {
  const v = store.values;
  const t = store.toggles;

  if (!t.TA12) {
    zoomPhase += v.A1 * dt * (t.TA13 ? -1 : 1);
  }
  const zoom = (v.FADER ?? 1) * Math.pow(2, zoomPhase);
  if (!t.TA12) {
    panAccumX += (v.A5 * dt) / zoom;
    panAccumY += (v.A6 * dt) / zoom;
  }

  fadeTrails(mainCtx, w, h, v.B6);
  ensureBuffer(w, h);

  const aspect = bw / bh;
  const halfH = 1.25 / zoom;
  const halfW = halfH * aspect;
  const centerX = panAccumX;
  const centerY = panAccumY;

  const maxIter = Math.max(5, Math.round(v.A2));
  const power = v.A3;
  const blend = v.A4;
  const juliaRe = v.A7, juliaIm = v.A8;
  const burningShip = !!t.TA3;
  const tricorn = !!t.TA4;
  const orbitTrap = !!t.TA2;
  const colorByAngle = !!t.TA7;
  const smoothColoring = !!t.TA1;
  const stripeOn = !!t.TA8;
  const edgeGlow = !!t.TA6;
  const bandWidth = Math.max(1, v.B7);
  const baseHue = v.B1, hueSpread = v.B2, sat = v.B3, bright = v.B4;
  const fastSquare = Math.abs(power - 2) < 1e-6;
  const paletteId = store.activeRadioMember('palette') || 'TB1';
  const pal = PALETTES[paletteId] || PALETTES.TB1;

  let sawInterior = false, sawEscaped = false;

  const data = imgData.data;
  let idx = 0;
  for (let py = 0; py < bh; py++) {
    const im0 = centerY + (py / bh - 0.5) * 2 * halfH;
    for (let px = 0; px < bw; px++, idx += 4) {
      const re0 = centerX + (px / bw - 0.5) * 2 * halfW;

      let zr = re0 * blend, zi = im0 * blend;
      const cr = re0 * (1 - blend) + juliaRe * blend;
      const ci = im0 * (1 - blend) + juliaIm * blend;

      let n = 0, escaped = false, minD = Infinity, stripeSum = 0;
      if (fastSquare) {
        for (; n < maxIter; n++) {
          if (burningShip) { zr = Math.abs(zr); zi = Math.abs(zi); }
          if (tricorn) zi = -zi;
          const zr2 = zr * zr - zi * zi + cr;
          zi = 2 * zr * zi + ci;
          zr = zr2;
          const mag2 = zr * zr + zi * zi;
          if (orbitTrap) { const d = Math.sqrt(mag2); if (d < minD) minD = d; }
          if (stripeOn) stripeSum += (Math.sin(STRIPE_FREQ * Math.atan2(zi, zr)) + 1) * 0.5;
          if (mag2 > ESCAPE_R2) { escaped = true; break; }
        }
      } else {
        for (; n < maxIter; n++) {
          if (burningShip) { zr = Math.abs(zr); zi = Math.abs(zi); }
          if (tricorn) zi = -zi;
          const r = Math.hypot(zr, zi) || 1e-12;
          const theta = Math.atan2(zi, zr);
          const newR = Math.pow(r, power);
          const newTheta = theta * power;
          zr = newR * Math.cos(newTheta) + cr;
          zi = newR * Math.sin(newTheta) + ci;
          const mag2 = zr * zr + zi * zi;
          if (orbitTrap) { const d = Math.sqrt(mag2); if (d < minD) minD = d; }
          if (stripeOn) stripeSum += (Math.sin(STRIPE_FREQ * Math.atan2(zi, zr)) + 1) * 0.5;
          if (mag2 > ESCAPE_R2) { escaped = true; break; }
        }
      }

      let tCol, forceDark = false;
      if (orbitTrap) {
        tCol = minD * 1.2;
      } else if (escaped) {
        if (colorByAngle) {
          tCol = (Math.atan2(zi, zr) + Math.PI) / (2 * Math.PI);
        } else {
          const mag = Math.sqrt(zr * zr + zi * zi);
          const nSmooth = smoothColoring ? n + 1 - Math.log2(Math.log2(mag)) : n;
          tCol = nSmooth / bandWidth;
        }
      } else {
        tCol = 0; forceDark = true;
      }
      if (escaped) sawEscaped = true; else sawInterior = true;

      const hue = baseHue + tCol * hueSpread;
      let { h: ph, s: ps, b: pb } = pal(((hue % 360) + 360) % 360, sat, forceDark ? bright * 0.12 : bright);
      if (edgeGlow && escaped) {
        const nb = n / maxIter;
        pb = Math.min(100, pb + nb * nb * 40);
      }
      if (stripeOn && n > 0) {
        pb = clamp(pb * (0.4 + 0.6 * (stripeSum / n)), 0, 100);
      }

      const { r, g, b } = hslToRgb(ph, ps, pb);
      data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = 255;
    }
  }

  isLost = !(sawInterior && sawEscaped);
  if (isLost && !t.TA12) {
    if (lostSince == null) lostSince = time;
    // No canvas clear here: this frame's (already-blank) bitmap still gets
    // composited below as usual, and the reset view renders fresh next frame.
    else if (time - lostSince > 3) resetView(store);
  } else {
    lostSince = null;
  }

  bufCtx.putImageData(imgData, 0, 0);
  scratchCtx.clearRect(0, 0, w, h);
  // The internal buffer is much lower-res than the screen (see file header)
  // - ask for the best upscale filtering the browser has so the boundary
  // reads as finely detailed rather than blocky.
  scratchCtx.imageSmoothingEnabled = true;
  scratchCtx.imageSmoothingQuality = 'high';
  scratchCtx.drawImage(buf, 0, 0, bw, bh, 0, 0, w, h);

  if (t.TA9) { // Mirror Y: flip across the real axis
    scratchCtx.save();
    scratchCtx.globalAlpha = 0.5;
    scratchCtx.translate(0, h);
    scratchCtx.scale(1, -1);
    scratchCtx.drawImage(buf, 0, 0, bw, bh, 0, 0, w, h);
    scratchCtx.restore();
  }
  if (t.TA10) { // Mirror X: flip across the imaginary axis
    scratchCtx.save();
    scratchCtx.globalAlpha = 0.5;
    scratchCtx.translate(w, 0);
    scratchCtx.scale(-1, 1);
    scratchCtx.drawImage(buf, 0, 0, bw, bh, 0, 0, w, h);
    scratchCtx.restore();
  }

  if (t.TA14 || t.TA5) {
    const screenXOf = (re) => (((re - centerX) / halfW) * 0.5 + 0.5) * w;
    const screenYOf = (im) => (((im - centerY) / halfH) * 0.5 + 0.5) * h;
    scratchCtx.save();
    if (t.TA14) {
      scratchCtx.strokeStyle = 'rgba(255,255,255,0.18)';
      scratchCtx.lineWidth = 1;
      const x0 = screenXOf(0);
      if (x0 > 0 && x0 < w) { scratchCtx.beginPath(); scratchCtx.moveTo(x0, 0); scratchCtx.lineTo(x0, h); scratchCtx.stroke(); }
      const y0 = screenYOf(0);
      if (y0 > 0 && y0 < h) { scratchCtx.beginPath(); scratchCtx.moveTo(0, y0); scratchCtx.lineTo(w, y0); scratchCtx.stroke(); }
    }
    if (t.TA5) {
      const cx = w / 2, cy = h / 2;
      scratchCtx.strokeStyle = 'rgba(255,255,255,0.6)';
      scratchCtx.lineWidth = 1.5;
      scratchCtx.beginPath(); scratchCtx.moveTo(cx - 10, cy); scratchCtx.lineTo(cx + 10, cy); scratchCtx.stroke();
      scratchCtx.beginPath(); scratchCtx.moveTo(cx, cy - 10); scratchCtx.lineTo(cx, cy + 10); scratchCtx.stroke();
    }
    scratchCtx.restore();
  }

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

// Shared by the TA16 button / "R" key and by auto-recovery: resets everything
// that defines WHERE you're looking (pan/zoom-phase accumulators, and the
// Master Zoom fader itself - a fader cranked way up is just as much a way to
// end up lost as pan/zoom drift is, and unlike the drift knobs it has no
// other "undo"). Leaves WHAT it looks like (colors, iterations, toggles)
// alone - that's "Reset to Defaults"'s job, a separate, heavier action.
function resetView(store) {
  zoomPhase = 0;
  panAccumX = -0.5;
  panAccumY = 0;
  store.setValue('FADER', faderParam.default);
  isLost = false;
  lostSince = null;
}

function onMomentary(id, { mainCtx, w, h, store }) {
  if (id === 'TA16') {
    resetView(store);
    resetTrails(mainCtx, w, h);
  }
}

function formatZoom(z) {
  if (z >= 1e9) return `${(z / 1e9).toFixed(1)}B×`;
  if (z >= 1e6) return `${(z / 1e6).toFixed(1)}M×`;
  if (z >= 1e3) return `${(z / 1e3).toFixed(1)}k×`;
  return `${z.toFixed(1)}×`;
}

function statusLabel(store) {
  const id = store.activeRadioMember('palette');
  const def = id && store.toggleDefById(id);
  const paletteName = def ? def.name : 'Fractal';
  const zoom = (store.values.FADER ?? 1) * Math.pow(2, zoomPhase);
  let label = `${paletteName} · ${formatZoom(zoom)} zoom`;
  if (isLost) label += ' · nothing in view — press R';
  return label;
}

export const scene = {
  id: 'fractal',
  name: 'Fractal Explorer',
  continuousParams,
  faderParam,
  toggleParams,
  render,
  resetTrails,
  onMomentary,
  statusLabel,
};
