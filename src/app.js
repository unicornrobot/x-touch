import { store } from './state.js';
import { initGeometry, resizeGeometry, renderFrame, resetTrails } from './geometry.js';
import { buildSettingsTab, buildPanel, buildMidiLog, buildPresetsTab, buildSceneSwitcher, setupTabs, setupKeyboardShortcuts } from './ui.js';
import { sendEncoderFeedback, sendToggleFeedback, sendAllEncoderFeedback, sendAllToggleFeedback } from './midi.js';

const canvas = document.getElementById('viz');
const ctx = canvas.getContext('2d');

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  resizeGeometry(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', resize);
window.addEventListener('beforeunload', () => store._flushValues());

initGeometry();
resize();
resetTrails(ctx, window.innerWidth, window.innerHeight);

buildSettingsTab();
buildSceneSwitcher();
buildPanel();
buildMidiLog();
buildPresetsTab();
setupTabs();
setupKeyboardShortcuts();

store.subscribe((evt) => {
  if (evt.type === 'momentary') {
    store.scene.onMomentary?.(evt.id, { mainCtx: ctx, w: window.innerWidth, h: window.innerHeight, store });
  } else if (evt.type === 'scene') {
    resetTrails(ctx, window.innerWidth, window.innerHeight);
  } else if (evt.type === 'scene-reset') {
    // Resetting knob/toggle values isn't the whole picture for a scene like
    // Fractal Explorer, which also carries its own view state (zoom/pan)
    // outside the store - run the scene's own "reset" action too (the same
    // thing its TA16 button does) so Reset to Defaults actually gets you
    // back to a recognizable view, not just default-valued knobs.
    store.scene.onMomentary?.('TA16', { mainCtx: ctx, w: window.innerWidth, h: window.innerHeight, store });
    sendAllEncoderFeedback();
    sendAllToggleFeedback();
  }
  // Single source of truth for hardware LED feedback: fires no matter what
  // changed the state - real hardware, the mock controller, a panel click,
  // or Default Mapping - so the X-Touch Mini's encoder rings and button
  // LEDs always track the app, not just the direction they came from.
  if (evt.type === 'value') sendEncoderFeedback(evt.id);
  else if (evt.type === 'toggle') sendToggleFeedback(evt.id);
});

const hud = document.getElementById('hud');

let last = performance.now();
let fps = 60;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fps += (1 / Math.max(dt, 1 / 240) - fps) * 0.05;

  renderFrame(ctx, window.innerWidth, window.innerHeight, now / 1000, dt);

  hud.textContent = `${store.scene.name} · ${store.scene.statusLabel(store)} · ${fps.toFixed(0)} fps`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
