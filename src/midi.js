// Web MIDI I/O: parsing, MIDI-Learn, and LED feedback to the hardware.
import { store, norm01 } from './state.js';

const RELATIVE_SENSITIVITY = 1 / 60; // fraction of param range per relative "click"

export const midi = {
  access: null,
  input: null,
  output: null,
  learning: null, // controlId currently waiting for a message
  log: [], // recent raw messages, newest first
  listeners: new Set(),
  // Best-effort inferred current hardware layer ('A'|'B'|null). The X-Touch
  // Mini's Layer button itself sends no MIDI message - this can only be
  // inferred from which layer's control a subsequent mapped message
  // resolves to, so it lags one touch behind an actual physical layer
  // switch, and stays null until at least one control has been learned.
  lastActiveLayer: null,
};

function emit(evt) {
  for (const fn of midi.listeners) fn(evt);
}

export function subscribeMidi(fn) {
  midi.listeners.add(fn);
  return () => midi.listeners.delete(fn);
}

export async function initMidi() {
  if (!navigator.requestMIDIAccess) {
    emit({ type: 'unsupported' });
    return;
  }
  try {
    // Some browser versions have had bugs where non-sysex access doesn't
    // fully enable input delivery; sysex:true is the more permissive grant
    // and we don't rely on sysex data, so prefer it and fall back if denied.
    midi.access = await navigator.requestMIDIAccess({ sysex: true });
  } catch (err) {
    try {
      midi.access = await navigator.requestMIDIAccess({ sysex: false });
    } catch (err2) {
      emit({ type: 'error', error: err2 });
      return;
    }
  }
  midi.access.onstatechange = () => emit({ type: 'devices' });
  emit({ type: 'ready' });
}

export function listInputs() {
  if (!midi.access) return [];
  return [...midi.access.inputs.values()];
}
export function listOutputs() {
  if (!midi.access) return [];
  return [...midi.access.outputs.values()];
}

let inputStateChangeHandler = null;
let outputStateChangeHandler = null;

export async function selectInput(id) {
  if (midi.input) {
    // Use removeEventListener (not the .onmidimessage property) - some
    // browser versions (notably Firefox) have had bugs where that IDL
    // attribute isn't reliably wired for MIDIInput even though
    // addEventListener works fine.
    midi.input.removeEventListener('midimessage', onMidiMessage);
    if (inputStateChangeHandler) midi.input.removeEventListener('statechange', inputStateChangeHandler);
  }
  midi.input = null;
  if (!midi.access || !id) { emit({ type: 'input-selected', input: null }); return; }
  const input = midi.access.inputs.get(id);
  if (!input) return;
  // Explicitly open the port rather than relying on it auto-opening just
  // because a listener was attached - Chrome treats this as a harmless
  // no-op if already open, but some browsers need it to be explicit.
  try {
    await input.open();
  } catch (err) {
    emit({ type: 'error', error: err });
  }
  input.addEventListener('midimessage', onMidiMessage);
  inputStateChangeHandler = () => emit({ type: 'port-state', port: input });
  input.addEventListener('statechange', inputStateChangeHandler);
  midi.input = input;
  emit({ type: 'input-selected', input });
}

export async function selectOutput(id) {
  if (midi.output && outputStateChangeHandler) {
    midi.output.removeEventListener('statechange', outputStateChangeHandler);
  }
  midi.output = null;
  if (!midi.access || !id) { emit({ type: 'output-selected', output: null }); return; }
  const output = midi.access.outputs.get(id);
  if (!output) return;
  try {
    await output.open();
  } catch (err) {
    emit({ type: 'error', error: err });
  }
  outputStateChangeHandler = () => emit({ type: 'port-state', port: output });
  output.addEventListener('statechange', outputStateChangeHandler);
  midi.output = output;
  emit({ type: 'output-selected', output });
}

function parseMessage(data) {
  const status = data[0];
  const type4 = status & 0xf0;
  const channel = (status & 0x0f) + 1;
  const d1 = data[1] ?? 0;
  const d2 = data[2] ?? 0;
  if (type4 === 0x90) return { type: d2 > 0 ? 'note-on' : 'note-off', channel, number: d1, value: d2 };
  if (type4 === 0x80) return { type: 'note-off', channel, number: d1, value: d2 };
  if (type4 === 0xb0) return { type: 'cc', channel, number: d1, value: d2 };
  if (type4 === 0xe0) return { type: 'pitchbend', channel, number: 0, value: (d2 << 7) | d1 };
  return null;
}

// Collapse note-on/note-off into a single "note" family key for mapping
// purposes (so Learn captures one binding regardless of on/off state).
function mappingKeyType(msg) {
  return msg.type === 'note-off' ? 'note' : (msg.type === 'note-on' ? 'note' : msg.type);
}

// Control IDs encode layer as a prefix (A1-A8/B1-B8, TA1-16/TB1-16); FADER
// has none since it isn't layer-dependent.
function layerOfControl(id) {
  if (id === 'FADER') return null;
  const c = id[0] === 'T' ? id[1] : id[0];
  return c === 'A' || c === 'B' ? c : null;
}

function onMidiMessage(e) {
  const msg = parseMessage(e.data);
  if (!msg) return;
  feedMessage(msg);
}

// Shared by real hardware input and the on-screen mock controller, so both
// paths exercise identical learn/mapping/feedback logic.
export function feedMessage(msg) {
  midi.log.unshift({ ...msg, t: performance.now() });
  if (midi.log.length > 60) midi.log.length = 60;
  emit({ type: 'message', msg });

  if (midi.learning) {
    // Ignore note-off while learning; wait for a real press/turn.
    if (msg.type === 'note-off') return;
    const controlId = midi.learning;
    const bindMsg = { type: mappingKeyType(msg), channel: msg.channel, number: msg.number };
    const mode = guessMode(msg);
    store.bind(controlId, bindMsg, mode);
    midi.learning = null;
    emit({ type: 'learned', id: controlId });
    return;
  }

  const lookupMsg = { type: mappingKeyType(msg), channel: msg.channel, number: msg.number };
  const controlId = store.controlForMessage(lookupMsg);
  if (!controlId) return;

  const layer = layerOfControl(controlId);
  if (layer && midi.lastActiveLayer !== layer) {
    midi.lastActiveLayer = layer;
    emit({ type: 'layer', layer });
  }

  if (msg.type === 'cc' || msg.type === 'pitchbend') {
    handleContinuous(controlId, msg);
  } else if (msg.type === 'note-on') {
    store.pressToggle(controlId);
  }
}

function guessMode(msg) {
  // Values clustered tightly around 64 (1-63 / 65-127) with nothing near
  // the extremes are a decent heuristic for a relative/incremental encoder.
  if (msg.type === 'cc' && (msg.value === 1 || msg.value === 127 || msg.value === 63 || msg.value === 65)) {
    return 'absolute';
  }
  return 'absolute';
}

function handleContinuous(controlId, msg) {
  const binding = store.mapping[controlId];
  const mode = binding?.mode || 'absolute';
  if (mode === 'relative') {
    const v = msg.value;
    let delta = 0;
    if (v > 0 && v < 64) delta = v;
    else if (v > 64) delta = -(128 - v);
    store.nudge(controlId, delta * RELATIVE_SENSITIVITY);
  } else {
    const max = msg.type === 'pitchbend' ? 16383 : 127;
    store.setNorm(controlId, msg.value / max);
  }
}

export function startLearn(controlId) {
  midi.learning = controlId;
  emit({ type: 'learn-start', id: controlId });
}
export function cancelLearn() {
  midi.learning = null;
  emit({ type: 'learn-cancel' });
}

export function setBindingMode(controlId, mode) {
  const b = store.mapping[controlId];
  if (!b) return;
  store.bind(controlId, { type: b.type, channel: b.channel, number: b.number }, mode);
}

// ---- LED feedback to hardware (best-effort; harmless if unsupported) ----

export function sendToggleFeedback(controlId) {
  if (!midi.output) return;
  const b = store.mapping[controlId];
  if (!b || b.type !== 'note') return;
  const on = !!store.toggles[controlId];
  const status = 0x90 | ((b.channel - 1) & 0x0f);
  midi.output.send([status, b.number, on ? 127 : 0]);
}

export function sendAllToggleFeedback() {
  if (!midi.output) return;
  for (const id of Object.keys(store.toggles)) sendToggleFeedback(id);
}

export function sendEncoderFeedback(controlId) {
  if (!midi.output) return;
  const b = store.mapping[controlId];
  if (!b || b.type !== 'cc') return;
  const p = store.paramById(controlId);
  if (!p) return;
  const t = norm01(p, store.values[controlId]);
  const status = 0xb0 | ((b.channel - 1) & 0x0f);
  midi.output.send([status, b.number, Math.round(Math.min(1, Math.max(0, t)) * 127)]);
}

export function sendAllEncoderFeedback() {
  if (!midi.output) return;
  for (const p of store.allParams()) sendEncoderFeedback(p.id);
}
