// Shared post-processing FX any scene can use. Pure functions over an
// explicit canvas context - no scene-specific state or control IDs - so a
// new scene gets the same FX toolkit (and the same TA/TB button layout
// convention) for free instead of reimplementing it.
const TAU = Math.PI * 2;

export function fadeTrails(mainCtx, w, h, trailsAmount) {
  mainCtx.save();
  mainCtx.globalCompositeOperation = 'source-over';
  mainCtx.fillStyle = `rgba(6,4,14,${(1 - trailsAmount).toFixed(3)})`;
  mainCtx.fillRect(0, 0, w, h);
  mainCtx.restore();
}

export function clearToBg(mainCtx, w, h) {
  mainCtx.save();
  mainCtx.fillStyle = '#06040e';
  mainCtx.fillRect(0, 0, w, h);
  mainCtx.restore();
}

// Composites the offscreen `scratch` canvas onto mainCtx, picking one of
// the mutually-exclusive "how the scene itself is drawn in" effects.
export function compositeScratch(mainCtx, scratch, w, h, { chromaticAberration = 0, mirror4x = false, bloom = false } = {}) {
  if (chromaticAberration > 0) applyChromaticAberration(mainCtx, scratch, chromaticAberration);
  else if (mirror4x) applyMirror4x(mainCtx, scratch, w, h);
  else {
    mainCtx.save();
    mainCtx.globalCompositeOperation = 'lighter';
    mainCtx.drawImage(scratch, 0, 0);
    mainCtx.restore();
  }
  if (bloom) applyBloom(mainCtx, scratch);
}

function applyChromaticAberration(mainCtx, scratch, offset) {
  mainCtx.save();
  mainCtx.globalCompositeOperation = 'lighter';
  mainCtx.globalAlpha = 0.5;
  mainCtx.drawImage(scratch, -offset, 0);
  mainCtx.drawImage(scratch, offset, 0);
  mainCtx.restore();
}

function applyBloom(mainCtx, scratch) {
  mainCtx.save();
  mainCtx.filter = 'blur(10px)';
  mainCtx.globalAlpha = 0.55;
  mainCtx.globalCompositeOperation = 'lighter';
  mainCtx.drawImage(scratch, 0, 0);
  mainCtx.filter = 'none';
  mainCtx.restore();
}

function applyMirror4x(mainCtx, scratch, w, h) {
  const qw = w / 2, qh = h / 2;
  mainCtx.save();
  mainCtx.globalCompositeOperation = 'lighter';
  mainCtx.globalAlpha = 0.9;
  mainCtx.drawImage(scratch, 0, 0, qw, qh, 0, 0, qw, qh);
  mainCtx.save();
  mainCtx.translate(w, 0); mainCtx.scale(-1, 1);
  mainCtx.drawImage(scratch, 0, 0, qw, qh, 0, 0, qw, qh);
  mainCtx.restore();
  mainCtx.save();
  mainCtx.translate(0, h); mainCtx.scale(1, -1);
  mainCtx.drawImage(scratch, 0, 0, qw, qh, 0, 0, qw, qh);
  mainCtx.restore();
  mainCtx.save();
  mainCtx.translate(w, h); mainCtx.scale(-1, -1);
  mainCtx.drawImage(scratch, 0, 0, qw, qh, 0, 0, qw, qh);
  mainCtx.restore();
  mainCtx.restore();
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

function applyScanlines(mainCtx, w, h) {
  mainCtx.save();
  mainCtx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < h; y += 3) mainCtx.fillRect(0, y, w, 1);
  mainCtx.restore();
}

// `glitchState` is an owned-by-the-caller {until,bands,nextAt} bag so each
// scene gets independent glitch timing instead of sharing one global timer.
function applyGlitch(mainCtx, w, h, time, glitchState) {
  if (time > glitchState.nextAt) {
    glitchState.until = time + 90 + Math.random() * 160;
    glitchState.nextAt = time + 600 + Math.random() * 1400;
    glitchState.bands = [];
    const bands = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < bands; i++) {
      glitchState.bands.push({
        y: Math.random() * h,
        hgt: 6 + Math.random() * 28,
        dx: (Math.random() - 0.5) * 60,
      });
    }
  }
  if (time < glitchState.until) {
    for (const band of glitchState.bands) {
      mainCtx.drawImage(mainCtx.canvas, 0, band.y, w, band.hgt, band.dx, band.y, w, band.hgt);
    }
  }
}

// `shakeState` is an owned-by-the-caller {strobeFlash} bag, same reasoning.
export function applyFullscreenFx(mainCtx, w, h, time, glitchState, shakeState, { vignette = 0, scanlines = false, glitch = false, strobe = false, invert = false } = {}) {
  if (vignette > 0) drawVignette(mainCtx, w, h, vignette);
  if (scanlines) applyScanlines(mainCtx, w, h);
  if (glitch) applyGlitch(mainCtx, w, h, time, glitchState);
  if (strobe) {
    shakeState.strobeFlash = Math.random() < 0.06 ? 1 : shakeState.strobeFlash * 0.7;
    if (shakeState.strobeFlash > 0.05) {
      mainCtx.save();
      mainCtx.globalAlpha = shakeState.strobeFlash * 0.8;
      mainCtx.fillStyle = '#fff';
      mainCtx.fillRect(0, 0, w, h);
      mainCtx.restore();
    }
  }
  if (invert) {
    mainCtx.save();
    mainCtx.globalCompositeOperation = 'difference';
    mainCtx.fillStyle = '#fff';
    mainCtx.fillRect(0, 0, w, h);
    mainCtx.restore();
  }
}

export function makeGlitchState() { return { until: 0, bands: [], nextAt: 0 }; }
export function makeShakeState() { return { strobeFlash: 0 }; }

export { TAU };
