// Central runtime state + mapping/scene persistence. Control IDs encode
// hardware layer (A/B) so Layer-A and Layer-B bindings are independent and
// BOTH stay live at once (see README for why). Param/toggle *definitions*
// live in scene modules (src/scenes/*.js); the Store just holds whichever
// scene is active plus its values/toggles, and the MIDI mapping, which is
// global and scene-independent.
import { norm01, denorm } from './math.js';
import { SCENES, DEFAULT_SCENE_ID, sceneById } from './scenes/index.js';

const MAPPING_KEY = 'xtouch-sacred-geometry-mapping-v1';
const ACTIVE_SCENE_KEY = 'xtouch-active-scene-v1';

class Store {
  constructor() {
    this.mapping = {}; // controlId -> {type:'cc'|'note'|'pitchbend', channel, number, mode}
    this.reverseIndex = {}; // "type:channel:number" -> controlId
    this.listeners = new Set();
    this.lastActivity = {}; // controlId -> timestamp, for UI flash

    this.scene = sceneById(this._loadActiveSceneId());
    this.sceneId = this.scene.id;
    this.values = {}; // controlId -> current real value
    this.toggles = {}; // controlId -> boolean
    this._resetValuesAndTogglesToDefaults();
    this._loadValues();
    this._loadToggles();
    this._loadMapping();
  }

  // ---- scene ----

  continuousParams() { return this.scene.continuousParams; }
  faderParam() { return this.scene.faderParam; }
  toggleParams() { return this.scene.toggleParams; }

  allParams() {
    return [...this.continuousParams(), this.faderParam()];
  }

  paramById(id) {
    return this.allParams().find(p => p.id === id);
  }

  toggleDefById(id) {
    return this.toggleParams().find(t => t.id === id);
  }

  listScenes() {
    return SCENES;
  }

  setScene(id) {
    const next = sceneById(id);
    if (!next || next.id === this.sceneId) return;
    this._flushValues();
    this.scene = next;
    this.sceneId = next.id;
    this._resetValuesAndTogglesToDefaults();
    this._loadValues();
    this._loadToggles();
    this._saveActiveSceneId();
    this._emit({ type: 'scene', id: next.id });
  }

  _resetValuesAndTogglesToDefaults() {
    this.values = {};
    this.toggles = {};
    for (const p of this.continuousParams()) this.values[p.id] = p.default;
    this.values[this.faderParam().id] = this.faderParam().default;
    for (const t of this.toggleParams()) this.toggles[t.id] = !!t.default;
  }

  // Resets every control of the ACTIVE scene back to its default value/
  // state (not the MIDI mapping, which is independent of scene and of
  // this). A single 'scene-reset' event covers it, rather than one
  // 'value'/'toggle' event per control, since every control changes at once.
  resetSceneToDefaults() {
    this._resetValuesAndTogglesToDefaults();
    this._flushValues();
    this._saveToggles();
    this._emit({ type: 'scene-reset' });
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit(evt) {
    for (const fn of this.listeners) fn(evt);
  }

  setValue(id, value) {
    this.values[id] = value;
    this.lastActivity[id] = performance.now();
    this._saveValues();
    this._emit({ type: 'value', id, value });
  }

  setNorm(id, t) {
    const p = this.paramById(id);
    if (!p) return;
    this.setValue(id, denorm(p, Math.min(1, Math.max(0, t))));
  }

  nudge(id, deltaNorm) {
    const p = this.paramById(id);
    if (!p) return;
    const t = norm01(p, this.values[id]) + deltaNorm;
    this.setNorm(id, t);
  }

  setToggle(id, value) {
    const def = this.toggleDefById(id);
    if (!def) return;
    // Track every id whose boolean actually flips - for a radio group that
    // includes the siblings being turned off, not just the one turned on -
    // so every listener (UI rows, hardware LED feedback) learns about all
    // of them, not just the one explicitly pressed.
    const changed = [];
    if (def.radio) {
      for (const t of this.toggleParams()) {
        if (t.radio !== def.radio) continue;
        const next = (t.id === id);
        if (this.toggles[t.id] !== next) changed.push(t.id);
        this.toggles[t.id] = next;
      }
    } else {
      if (this.toggles[id] !== value) changed.push(id);
      this.toggles[id] = value;
    }
    this.lastActivity[id] = performance.now();
    this._saveToggles();
    for (const cid of changed) this._emit({ type: 'toggle', id: cid });
  }

  pressToggle(id) {
    const def = this.toggleDefById(id);
    if (!def) return;
    if (def.momentary) {
      this.lastActivity[id] = performance.now();
      this._emit({ type: 'momentary', id });
      return;
    }
    if (def.radio) {
      this.setToggle(id, true);
    } else {
      this.setToggle(id, !this.toggles[id]);
    }
  }

  // Returns the currently-active member id of a radio group (e.g. 'palette'),
  // falling back to the group's first member if somehow none are active.
  activeRadioMember(radioGroup) {
    const group = this.toggleParams().filter(t => t.radio === radioGroup);
    const active = group.find(t => this.toggles[t.id]);
    return active ? active.id : (group[0] && group[0].id);
  }

  // ---- mapping (global, scene-independent) ----

  keyFor(msg) {
    return `${msg.type}:${msg.channel}:${msg.number}`;
  }

  bind(controlId, msg, mode) {
    // remove any previous binding pointing at the same raw control
    const newKey = this.keyFor(msg);
    for (const k of Object.keys(this.reverseIndex)) {
      if (this.reverseIndex[k] === controlId) delete this.reverseIndex[k];
    }
    this.mapping[controlId] = { ...msg, mode: mode || 'absolute' };
    this.reverseIndex[newKey] = controlId;
    this._saveMapping();
    this._emit({ type: 'mapping', id: controlId });
  }

  unbind(controlId) {
    const m = this.mapping[controlId];
    if (m) delete this.reverseIndex[this.keyFor(m)];
    delete this.mapping[controlId];
    this._saveMapping();
    this._emit({ type: 'mapping', id: controlId });
  }

  controlForMessage(msg) {
    return this.reverseIndex[this.keyFor(msg)];
  }

  applyDefaultGuessMapping() {
    // Best-effort guess for a factory-standard-mode X-Touch Mini
    // (Layer A = MIDI channel 1, Layer B = MIDI channel 2; encoders CC1-8,
    // fader CC9, button rows notes 0-15 per layer). Verify with the MIDI
    // monitor and re-Learn anything that doesn't respond correctly -
    // X-Touch Editor configs vary. This control-ID shape (A1-8/B1-8/FADER/
    // TA1-16/TB1-16) is fixed across every scene, so the guess doesn't need
    // to look at the active scene's param list.
    for (let i = 0; i < 8; i++) this.bind(`A${i + 1}`, { type: 'cc', channel: 1, number: i + 1 }, 'absolute');
    for (let i = 0; i < 8; i++) this.bind(`B${i + 1}`, { type: 'cc', channel: 2, number: i + 1 }, 'absolute');
    this.bind('FADER', { type: 'cc', channel: 1, number: 9 }, 'absolute');
    for (let i = 0; i < 16; i++) this.bind(`TA${i + 1}`, { type: 'note', channel: 1, number: i }, 'absolute');
    for (let i = 0; i < 16; i++) this.bind(`TB${i + 1}`, { type: 'note', channel: 2, number: i }, 'absolute');
    this._emit({ type: 'mapping-bulk' });
  }

  clearAllMappings() {
    this.mapping = {};
    this.reverseIndex = {};
    this._saveMapping();
    this._emit({ type: 'mapping-bulk' });
  }

  _saveMapping() {
    try { localStorage.setItem(MAPPING_KEY, JSON.stringify(this.mapping)); } catch {}
  }
  _loadMapping() {
    try {
      const raw = localStorage.getItem(MAPPING_KEY);
      if (!raw) return;
      this.mapping = JSON.parse(raw);
      for (const [id, msg] of Object.entries(this.mapping)) {
        this.reverseIndex[this.keyFor(msg)] = id;
      }
    } catch {}
  }

  // ---- per-scene persistence ----
  // Sacred Geometry keeps its id ('sacred-geometry') specifically so these
  // keys stay byte-identical to the original, scene-less storage keys -
  // existing users' saved toggles/values keep loading unchanged.

  _valuesKey() { return `xtouch-${this.sceneId}-values-v1`; }
  _togglesKey() { return `xtouch-${this.sceneId}-toggles-v1`; }

  _saveToggles() {
    try { localStorage.setItem(this._togglesKey(), JSON.stringify(this.toggles)); } catch {}
  }
  _loadToggles() {
    try {
      const raw = localStorage.getItem(this._togglesKey());
      if (!raw) return;
      Object.assign(this.toggles, JSON.parse(raw));
    } catch {}
  }

  _saveValues() {
    // Debounced: a live encoder turn can call setValue dozens of times a
    // second, and there's no need to hit localStorage on every one of them.
    clearTimeout(this._valuesSaveTimer);
    this._valuesSaveTimer = setTimeout(() => this._flushValues(), 200);
  }
  _flushValues() {
    clearTimeout(this._valuesSaveTimer);
    try { localStorage.setItem(this._valuesKey(), JSON.stringify(this.values)); } catch {}
  }
  _loadValues() {
    try {
      const raw = localStorage.getItem(this._valuesKey());
      if (!raw) return;
      const saved = JSON.parse(raw);
      for (const p of this.allParams()) {
        if (typeof saved[p.id] !== 'number' || Number.isNaN(saved[p.id])) continue;
        this.values[p.id] = Math.min(p.max, Math.max(p.min, saved[p.id]));
      }
    } catch {}
  }

  _loadActiveSceneId() {
    try {
      return localStorage.getItem(ACTIVE_SCENE_KEY) || DEFAULT_SCENE_ID;
    } catch {
      return DEFAULT_SCENE_ID;
    }
  }
  _saveActiveSceneId() {
    try { localStorage.setItem(ACTIVE_SCENE_KEY, this.sceneId); } catch {}
  }
}

export const store = new Store();
export { norm01, denorm };
