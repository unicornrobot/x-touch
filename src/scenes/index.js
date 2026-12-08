// Scene registry. A scene is a self-contained module exporting `scene`:
// { id, name, continuousParams, faderParam, toggleParams,
//   render({mainCtx, scratch, scratchCtx, w, h, time, dt, store}),
//   resetTrails(mainCtx, w, h), onMomentary(id, {mainCtx, w, h}),
//   statusLabel(store) }.
// Control IDs (A1-A8/B1-B8/FADER/TA1-16/TB1-16) and the raw MIDI mapping
// are global and scene-independent - only what each ID *means* (its param
// definition, its render effect) changes per scene. To add a scene: write
// src/scenes/<id>.js following that shape and add it to SCENES below.
import { scene as sacredGeometry } from './sacred-geometry.js';
import { scene as tree } from './tree.js';
import { scene as fractal } from './fractal.js';

export const SCENES = [sacredGeometry, tree, fractal];
export const DEFAULT_SCENE_ID = sacredGeometry.id;

export function sceneById(id) {
  return SCENES.find(s => s.id === id) || SCENES.find(s => s.id === DEFAULT_SCENE_ID);
}
