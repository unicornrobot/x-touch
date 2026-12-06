// Central parameter definitions + runtime state + mapping persistence.
// Control IDs encode hardware layer (A/B) so Layer-A and Layer-B bindings
// are independent and BOTH stay live at once (see README for why).

export const CONTINUOUS_PARAMS = [
  // Layer A encoders -> Form / Structure
  { id: 'A1', layer: 'A', kind: 'encoder', name: 'Rotation Speed', min: -1, max: 1, default: 0.15, group: 'Form' },
  { id: 'A2', layer: 'A', kind: 'encoder', name: 'Symmetry (Petals)', min: 3, max: 24, step: 1, default: 8, group: 'Form' },
  { id: 'A3', layer: 'A', kind: 'encoder', name: 'Ring Count', min: 1, max: 12, step: 1, default: 5, group: 'Form' },
  { id: 'A4', layer: 'A', kind: 'encoder', name: 'Scale', min: 0.3, max: 1.6, default: 0.9, group: 'Form' },
  { id: 'A5', layer: 'A', kind: 'encoder', name: 'Line Width', min: 0.5, max: 6, default: 1.4, group: 'Form' },
  { id: 'A6', layer: 'A', kind: 'encoder', name: 'Recursion Depth', min: 0, max: 4, step: 1, default: 1, group: 'Form' },
  { id: 'A7', layer: 'A', kind: 'encoder', name: 'Distortion', min: 0, max: 1, default: 0, group: 'Form' },
  { id: 'A8', layer: 'A', kind: 'encoder', name: 'Pulse Speed', min: 0, max: 2, default: 0.6, group: 'Form' },
  // Layer B encoders -> Color / Energy
  { id: 'B1', layer: 'B', kind: 'encoder', name: 'Hue', min: 0, max: 360, default: 42, group: 'Color' },
  { id: 'B2', layer: 'B', kind: 'encoder', name: 'Hue Spread', min: 0, max: 180, default: 40, group: 'Color' },
  { id: 'B3', layer: 'B', kind: 'encoder', name: 'Saturation', min: 0, max: 100, default: 80, group: 'Color' },
  { id: 'B4', layer: 'B', kind: 'encoder', name: 'Brightness', min: 10, max: 100, default: 58, group: 'Color' },
  { id: 'B5', layer: 'B', kind: 'encoder', name: 'Glow', min: 0, max: 40, default: 10, group: 'Color' },
  { id: 'B6', layer: 'B', kind: 'encoder', name: 'Trails', min: 0, max: 0.97, default: 0.1, group: 'Color' },
  { id: 'B7', layer: 'B', kind: 'encoder', name: 'Fill Opacity', min: 0, max: 1, default: 0.12, group: 'Color' },
  { id: 'B8', layer: 'B', kind: 'encoder', name: 'Vignette', min: 0, max: 1, default: 0.5, group: 'Color' },
];

export const FADER_PARAM = { id: 'FADER', layer: null, kind: 'fader', name: 'Master Zoom', min: 0.4, max: 2.5, default: 1 };

export const TOGGLE_PARAMS = [
  // Layer A buttons -> which structure layers are drawn / structural FX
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
  // Layer B buttons -> 1-8 palette select (radio), 9-16 color/post FX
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

export const PALETTE_IDS = TOGGLE_PARAMS.filter(t => t.radio === 'palette').map(t => t.id);

const MAPPING_KEY = 'xtouch-sacred-geometry-mapping-v1';
const TOGGLE_STATE_KEY = 'xtouch-sacred-geometry-toggles-v1';
const VALUES_KEY = 'xtouch-sacred-geometry-values-v1';

function norm01(p, v) {
  return (v - p.min) / (p.max - p.min);
}
function denorm(p, t) {
  let v = p.min + t * (p.max - p.min);
  if (p.step) v = Math.round(v / p.step) * p.step;
  return Math.min(p.max, Math.max(p.min, v));
}

class Store {
  constructor() {
    this.values = {}; // controlId -> current real value
    this.toggles = {}; // controlId -> boolean
    this.mapping = {}; // controlId -> {type:'cc'|'note'|'pitchbend', channel, number, mode}
    this.reverseIndex = {}; // "type:channel:number" -> controlId
    this.listeners = new Set();
    this.lastActivity = {}; // controlId -> timestamp, for UI flash

    for (const p of CONTINUOUS_PARAMS) this.values[p.id] = p.default;
    this.values[FADER_PARAM.id] = FADER_PARAM.default;
    for (const t of TOGGLE_PARAMS) this.toggles[t.id] = !!t.default;

    this._loadValues();
    this._loadToggles();
    this._loadMapping();
  }

  allParams() {
    return [...CONTINUOUS_PARAMS, FADER_PARAM];
  }

  paramById(id) {
    return this.allParams().find(p => p.id === id);
  }

  toggleDefById(id) {
    return TOGGLE_PARAMS.find(t => t.id === id);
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
      for (const t of TOGGLE_PARAMS) {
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

  activePalette() {
    return PALETTE_IDS.find(id => this.toggles[id]) || PALETTE_IDS[0];
  }

  // ---- mapping ----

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
    // X-Touch Editor configs vary.
    const encA = CONTINUOUS_PARAMS.filter(p => p.layer === 'A');
    const encB = CONTINUOUS_PARAMS.filter(p => p.layer === 'B');
    encA.forEach((p, i) => this.bind(p.id, { type: 'cc', channel: 1, number: i + 1 }, 'absolute'));
    encB.forEach((p, i) => this.bind(p.id, { type: 'cc', channel: 2, number: i + 1 }, 'absolute'));
    this.bind(FADER_PARAM.id, { type: 'cc', channel: 1, number: 9 }, 'absolute');

    const tA = TOGGLE_PARAMS.filter(t => t.layer === 'A');
    const tB = TOGGLE_PARAMS.filter(t => t.layer === 'B');
    tA.forEach((t, i) => this.bind(t.id, { type: 'note', channel: 1, number: i }, 'absolute'));
    tB.forEach((t, i) => this.bind(t.id, { type: 'note', channel: 2, number: i }, 'absolute'));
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
  _saveToggles() {
    try { localStorage.setItem(TOGGLE_STATE_KEY, JSON.stringify(this.toggles)); } catch {}
  }
  _loadToggles() {
    try {
      const raw = localStorage.getItem(TOGGLE_STATE_KEY);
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
    try { localStorage.setItem(VALUES_KEY, JSON.stringify(this.values)); } catch {}
  }
  _loadValues() {
    try {
      const raw = localStorage.getItem(VALUES_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      for (const p of this.allParams()) {
        if (typeof saved[p.id] !== 'number' || Number.isNaN(saved[p.id])) continue;
        this.values[p.id] = Math.min(p.max, Math.max(p.min, saved[p.id]));
      }
    } catch {}
  }
}

export const store = new Store();
export { norm01, denorm };
