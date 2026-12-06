// Thin rendering orchestrator: owns the shared offscreen scratch canvas and
// dispatches each frame to whichever scene is active. Scene modules (see
// src/scenes/*.js, registered in src/scenes/index.js) own all the actual
// drawing logic; this file just wires them into app.js's rAF loop.
import { store } from './state.js';

let scratch = null, scratchCtx = null;

export function initGeometry() {
  scratch = document.createElement('canvas');
  scratchCtx = scratch.getContext('2d');
}

export function resizeGeometry(w, h) {
  scratch.width = w;
  scratch.height = h;
}

export function renderFrame(mainCtx, w, h, time, dt) {
  store.scene.render({ mainCtx, scratch, scratchCtx, w, h, time, dt, store });
}

export function resetTrails(mainCtx, w, h) {
  store.scene.resetTrails(mainCtx, w, h);
}
