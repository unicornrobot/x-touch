// Presets (named snapshots of the current "look") and playlists (ordered
// sequences of presets that auto-advance, morphing continuous values and
// cutting toggles at each step). Independent of MIDI mapping - a preset
// captures what the visualization looks like, not which physical knob
// drives what.
import { store } from './state.js';

const PRESETS_KEY = 'xtouch-sacred-geometry-presets-v1';
const PLAYLISTS_KEY = 'xtouch-sacred-geometry-playlists-v1';
const TRANSITION_MS = 1200;
const DEFAULT_STEP_SECONDS = 8;

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

class PresetStore {
  constructor() {
    this.presets = []; // [{id, name, createdAt, snapshot: {values, toggles}}]
    this.playlists = []; // [{id, name, steps: [{presetId, duration}]}]
    this.listeners = new Set();
    this.playback = null; // {playlistId, stepIndex, paused} - runtime only, not persisted
    this._lastPlaylistId = null; // runtime only, for the Space-bar play/pause shortcut
    this._playGen = 0;
    this._stepTimer = null;
    this._tweenRaf = null;

    this._load();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  _emit(evt) {
    for (const fn of this.listeners) fn(evt);
  }

  // ---- snapshot capture/apply ----

  _captureSnapshot() {
    const values = {};
    for (const p of store.allParams()) values[p.id] = store.values[p.id];
    const toggles = {};
    for (const t of store.toggleParams()) {
      if (t.momentary) continue;
      toggles[t.id] = !!store.toggles[t.id];
    }
    return { sceneId: store.sceneId, values, toggles };
  }

  _applyTogglesInstant(toggles) {
    for (const [id, value] of Object.entries(toggles || {})) {
      const def = store.toggleDefById(id);
      if (!def) continue;
      // Radio groups: setToggle(id, value) ignores `value` and always
      // activates `id` - only call it for the member that's actually ON,
      // the cascade already turns every sibling off correctly.
      if (def.radio) {
        if (value) store.setToggle(id, true);
      } else {
        store.setToggle(id, value);
      }
    }
  }

  // ---- presets CRUD ----

  savePreset(name) {
    const preset = { id: uid(), name, createdAt: Date.now(), snapshot: this._captureSnapshot() };
    this.presets.push(preset);
    this._save();
    this._emit({ type: 'presets-changed' });
    return preset;
  }

  overwritePreset(id) {
    const preset = this.presets.find((p) => p.id === id);
    if (!preset) return;
    preset.snapshot = this._captureSnapshot();
    this._save();
    this._emit({ type: 'presets-changed' });
  }

  renamePreset(id, name) {
    const preset = this.presets.find((p) => p.id === id);
    if (!preset || !name) return;
    preset.name = name;
    this._save();
    this._emit({ type: 'presets-changed' });
  }

  deletePreset(id) {
    this.presets = this.presets.filter((p) => p.id !== id);
    for (const pl of this.playlists) {
      pl.steps = pl.steps.filter((s) => s.presetId !== id);
    }
    this._save();
    this._emit({ type: 'presets-changed' });
    this._emit({ type: 'playlists-changed' });
  }

  loadPreset(id) {
    const preset = this.presets.find((p) => p.id === id);
    if (!preset) return;
    // Presets saved before scenes existed have no sceneId - they were all
    // captured against the (only, at the time) sacred-geometry scene.
    const sceneId = preset.snapshot.sceneId || 'sacred-geometry';
    if (sceneId !== store.sceneId) store.setScene(sceneId);
    this._applyTogglesInstant(preset.snapshot.toggles);
    for (const [pid, value] of Object.entries(preset.snapshot.values || {})) {
      if (store.paramById(pid)) store.setValue(pid, value);
    }
  }

  // ---- playlists CRUD ----

  createPlaylist(name) {
    const pl = { id: uid(), name, steps: [] };
    this.playlists.push(pl);
    this._save();
    this._emit({ type: 'playlists-changed' });
    return pl;
  }

  renamePlaylist(id, name) {
    const pl = this.playlists.find((p) => p.id === id);
    if (!pl || !name) return;
    pl.name = name;
    this._save();
    this._emit({ type: 'playlists-changed' });
  }

  deletePlaylist(id) {
    if (this.playback?.playlistId === id) this.stop();
    this.playlists = this.playlists.filter((p) => p.id !== id);
    this._save();
    this._emit({ type: 'playlists-changed' });
  }

  addStep(playlistId, presetId, duration = DEFAULT_STEP_SECONDS) {
    const pl = this.playlists.find((p) => p.id === playlistId);
    if (!pl || !presetId) return;
    pl.steps.push({ presetId, duration });
    this._save();
    this._emit({ type: 'playlists-changed' });
  }

  removeStep(playlistId, index) {
    const pl = this.playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    pl.steps.splice(index, 1);
    this._save();
    this._emit({ type: 'playlists-changed' });
  }

  moveStep(playlistId, index, dir) {
    const pl = this.playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    const j = index + dir;
    if (j < 0 || j >= pl.steps.length) return;
    [pl.steps[index], pl.steps[j]] = [pl.steps[j], pl.steps[index]];
    this._save();
    this._emit({ type: 'playlists-changed' });
  }

  setStepDuration(playlistId, index, seconds) {
    const pl = this.playlists.find((p) => p.id === playlistId);
    if (!pl || !pl.steps[index]) return;
    pl.steps[index].duration = Math.min(600, Math.max(1, Math.round(seconds)));
    this._save();
    this._emit({ type: 'playlists-changed' });
  }

  // ---- playback ----

  play(playlistId) {
    const pl = this.playlists.find((p) => p.id === playlistId);
    if (!pl || !pl.steps.length) return;
    this._lastPlaylistId = playlistId;
    this._playGen++;
    this.playback = { playlistId, stepIndex: -1, paused: false };
    this._advance(this._playGen, 0);
  }

  stop() {
    this._playGen++;
    clearTimeout(this._stepTimer);
    if (this._tweenRaf) cancelAnimationFrame(this._tweenRaf);
    this.playback = null;
    this._emit({ type: 'playback-stopped' });
  }

  // Freezes the current step in place (timers cleared, playback state kept)
  // rather than fully stopping, so resume() can pick back up where it left
  // off instead of restarting the playlist.
  pause() {
    if (!this.playback || this.playback.paused) return;
    clearTimeout(this._stepTimer);
    if (this._tweenRaf) cancelAnimationFrame(this._tweenRaf);
    const elapsed = Date.now() - (this.playback.stepStartedAt || Date.now());
    this.playback.remainingMs = Math.max(250, (this.playback.stepDurationMs || DEFAULT_STEP_SECONDS * 1000) - elapsed);
    this.playback.paused = true;
    this._emit({ type: 'playback-paused' });
  }

  resume() {
    if (!this.playback || !this.playback.paused) return;
    this.playback.paused = false;
    const durationMs = this.playback.remainingMs || DEFAULT_STEP_SECONDS * 1000;
    this.playback.stepStartedAt = Date.now();
    this.playback.stepDurationMs = durationMs;
    clearTimeout(this._stepTimer);
    const gen = this._playGen;
    this._stepTimer = setTimeout(() => this._advance(gen, 0), durationMs);
    this._emit({ type: 'playback-resumed' });
  }

  // Space-bar convenience: pause if playing, resume if paused, or start
  // something sensible (the last playlist played, or the only one that
  // exists) if nothing is loaded at all.
  togglePlayPause() {
    if (this.playback && !this.playback.paused) { this.pause(); return; }
    if (this.playback && this.playback.paused) { this.resume(); return; }
    const id = this._lastPlaylistId || (this.playlists.length === 1 ? this.playlists[0].id : null);
    if (id) this.play(id);
  }

  next() {
    if (!this.playback) return;
    clearTimeout(this._stepTimer);
    this._advance(this._playGen, 0);
  }

  prev() {
    if (!this.playback) return;
    const pl = this.playlists.find((p) => p.id === this.playback.playlistId);
    if (!pl || !pl.steps.length) return;
    clearTimeout(this._stepTimer);
    this.playback.stepIndex = (this.playback.stepIndex - 2 + pl.steps.length) % pl.steps.length;
    this._advance(this._playGen, 0);
  }

  _advance(gen, attempt) {
    if (gen !== this._playGen || !this.playback) return;
    const pl = this.playlists.find((p) => p.id === this.playback.playlistId);
    if (!pl || !pl.steps.length) { this.stop(); return; }
    if (attempt > pl.steps.length) { this.stop(); return; } // every preset in the playlist is gone

    // Any advance (initial play, a scheduled timeout, or a manual
    // next/prev) means we're actively playing this step now.
    this.playback.paused = false;
    this.playback.stepIndex = (this.playback.stepIndex + 1) % pl.steps.length;
    const step = pl.steps[this.playback.stepIndex];
    const preset = this.presets.find((p) => p.id === step.presetId);
    if (!preset) { this._advance(gen, (attempt || 0) + 1); return; }

    const sceneId = preset.snapshot.sceneId || 'sacred-geometry';
    const switchingScene = sceneId !== store.sceneId;
    if (switchingScene) store.setScene(sceneId);

    this._applyTogglesInstant(preset.snapshot.toggles);
    if (switchingScene) {
      // Interpolating between two scenes' differently-meaning params makes
      // no sense - hard-cut the values instead of tweening across the cut.
      for (const [pid, value] of Object.entries(preset.snapshot.values || {})) {
        if (store.paramById(pid)) store.setValue(pid, value);
      }
    } else {
      const fromValues = { ...store.values };
      this._tween(fromValues, preset.snapshot.values, gen);
    }

    this._emit({ type: 'playback-step', playlistId: pl.id, stepIndex: this.playback.stepIndex, preset });

    clearTimeout(this._stepTimer);
    const durationMs = Math.max(1000, (step.duration || DEFAULT_STEP_SECONDS) * 1000);
    this.playback.stepStartedAt = Date.now();
    this.playback.stepDurationMs = durationMs;
    this._stepTimer = setTimeout(() => this._advance(gen, 0), durationMs);
  }

  _tween(fromValues, toValues, gen) {
    if (this._tweenRaf) cancelAnimationFrame(this._tweenRaf);
    const ids = Object.keys(toValues || {}).filter((id) => store.paramById(id));
    const start = performance.now();
    const step = (now) => {
      if (gen !== this._playGen) return;
      const t = Math.min(1, (now - start) / TRANSITION_MS);
      const eased = easeInOutQuad(t);
      for (const id of ids) {
        const a = fromValues[id];
        const b = toValues[id];
        if (typeof a !== 'number' || typeof b !== 'number') continue;
        store.setValue(id, a + (b - a) * eased);
      }
      if (t < 1) this._tweenRaf = requestAnimationFrame(step);
    };
    this._tweenRaf = requestAnimationFrame(step);
  }

  // ---- persistence ----

  _save() {
    try {
      localStorage.setItem(PRESETS_KEY, JSON.stringify(this.presets));
      localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(this.playlists));
    } catch {}
  }

  _load() {
    try {
      const raw = localStorage.getItem(PRESETS_KEY);
      if (raw) this.presets = JSON.parse(raw);
    } catch {}
    try {
      const raw = localStorage.getItem(PLAYLISTS_KEY);
      if (raw) this.playlists = JSON.parse(raw);
    } catch {}
  }
}

export const presetStore = new PresetStore();
