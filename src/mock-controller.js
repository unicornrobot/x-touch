// On-screen virtual X-Touch Mini. Emits the same {type,channel,number,value}
// shape as real hardware through feedMessage(), so the whole app is usable
// and demoable with no physical controller attached. Physical layout:
// 8 encoders on top, two rows of 8 buttons below, fader + layer switch on
// the right. Visuals are driven entirely by the live store (not by local
// drag state), so the mock always mirrors the app's current state no
// matter what changed it - real hardware, a preset load, playlist
// playback, or the mock itself.
import { feedMessage, subscribeMidi, midi } from './midi.js';
import { store, norm01 } from './state.js';

const LAYOUT = {
  A: { channel: 1 },
  B: { channel: 2 },
};

let currentLayer = 'A';
const encoderEls = []; // index -> {knob, label}
const buttonEls = []; // index -> {btn, label}
let faderEls = null; // {handle, label}
let layerBtns = null; // {a, b}

export function mountMockController(root) {
  root.innerHTML = '';
  encoderEls.length = 0;
  buttonEls.length = 0;
  faderEls = null;
  layerBtns = null;
  // If real hardware has already revealed which layer it's on (inferred
  // from a mapped control it sent data for) before the mock was opened,
  // start showing that layer rather than always defaulting to A.
  if (midi.lastActiveLayer) currentLayer = midi.lastActiveLayer;

  const grid = document.createElement('div');
  grid.className = 'mock-grid';

  const encoders = document.createElement('div');
  encoders.className = 'mock-row mock-encoders';
  for (let i = 0; i < 8; i++) encoders.appendChild(buildEncoder(i));
  grid.appendChild(encoders);

  const row1 = document.createElement('div');
  row1.className = 'mock-row mock-buttons-row';
  for (let i = 0; i < 8; i++) row1.appendChild(buildButton(i));
  grid.appendChild(row1);

  const row2 = document.createElement('div');
  row2.className = 'mock-row mock-buttons-row';
  for (let i = 8; i < 16; i++) row2.appendChild(buildButton(i));
  grid.appendChild(row2);

  root.appendChild(grid);

  const faderWrap = document.createElement('div');
  faderWrap.className = 'mock-fader-wrap';
  faderWrap.appendChild(buildFader());
  root.appendChild(faderWrap);

  root.appendChild(buildLayerSwitch());

  store.subscribe((evt) => {
    if (evt.type === 'value' || evt.type === 'toggle' || evt.type === 'scene' || evt.type === 'scene-reset') refreshAll();
  });

  // Follow the hardware's inferred current layer (see midi.js:
  // lastActiveLayer) - whenever a mapped control reveals which layer is
  // active, flip the mock's own switch and relabel everything to match.
  // A manual click here still works too; the next real hardware message
  // just takes precedence again, same as any other synced control.
  subscribeMidi((evt) => {
    if (evt.type === 'layer' && evt.layer !== currentLayer) {
      currentLayer = evt.layer;
      refreshLayerSwitch();
      refreshAll();
    }
  });

  refreshAll();
}

function idFor(index) {
  return `${currentLayer}${index + 1}`;
}

function refreshAll() {
  for (let i = 0; i < 8; i++) refreshEncoder(i);
  for (let i = 0; i < 16; i++) refreshButton(i);
  refreshFader();
}

function refreshEncoder(i) {
  const entry = encoderEls[i];
  if (!entry) return;
  const id = idFor(i);
  const p = store.paramById(id);
  if (!p) return;
  const t = norm01(p, store.values[id]);
  entry.knob.style.transform = `rotate(${-135 + t * 270}deg)`;
  entry.label.textContent = p.name;
}

function refreshButton(i) {
  const entry = buttonEls[i];
  if (!entry) return;
  const id = `T${currentLayer}${i + 1}`;
  const def = store.toggleDefById(id);
  if (!def) return;
  entry.label.textContent = def.name;
  entry.btn.classList.toggle('on', !!store.toggles[id] && !def.momentary);
}

function refreshFader() {
  if (!faderEls) return;
  const p = store.paramById('FADER');
  const t = norm01(p, store.values['FADER']);
  faderEls.handle.style.bottom = `${Math.max(0, Math.min(1, t)) * 100}%`;
  faderEls.label.textContent = p.name;
}

function refreshLayerSwitch() {
  if (!layerBtns) return;
  layerBtns.a.classList.toggle('active', currentLayer === 'A');
  layerBtns.b.classList.toggle('active', currentLayer === 'B');
}

function buildLayerSwitch() {
  const wrap = document.createElement('div');
  wrap.className = 'mock-layer-switch';
  const label = document.createElement('div');
  label.className = 'mock-label';
  label.textContent = 'Layer';
  const btnA = document.createElement('button');
  const btnB = document.createElement('button');
  btnA.textContent = 'A';
  btnB.textContent = 'B';
  btnA.onclick = () => { currentLayer = 'A'; refreshLayerSwitch(); refreshAll(); };
  btnB.onclick = () => { currentLayer = 'B'; refreshLayerSwitch(); refreshAll(); };
  layerBtns = { a: btnA, b: btnB };
  refreshLayerSwitch();
  wrap.appendChild(label);
  wrap.appendChild(btnA);
  wrap.appendChild(btnB);
  return wrap;
}

function buildEncoder(index) {
  const wrap = document.createElement('div');
  wrap.className = 'mock-encoder';
  const knob = document.createElement('div');
  knob.className = 'mock-knob';
  const dot = document.createElement('div');
  dot.className = 'mock-knob-dot';
  knob.appendChild(dot);
  const label = document.createElement('div');
  label.className = 'mock-label';
  wrap.appendChild(knob);
  wrap.appendChild(label);
  encoderEls[index] = { knob, label };

  let dragging = false;
  let lastY = 0;
  let dragT = 0.5; // working 0..1 position for the duration of one drag gesture

  knob.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastY = e.clientY;
    knob.setPointerCapture(e.pointerId);
    const id = idFor(index);
    const p = store.paramById(id);
    dragT = p ? norm01(p, store.values[id]) : 0.5;
  });
  knob.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dy = lastY - e.clientY;
    lastY = e.clientY;
    dragT = Math.max(0, Math.min(1, dragT + dy * 0.006));
    sendCC(index + 1, Math.round(dragT * 127));
  });
  knob.addEventListener('pointerup', (e) => {
    dragging = false;
    try { knob.releasePointerCapture(e.pointerId); } catch {}
  });
  // push-click of the encoder also sends a note (encoders are clickable on real hardware)
  knob.addEventListener('dblclick', () => sendNote(index, 127));

  return wrap;
}

function buildButton(index) {
  const btn = document.createElement('button');
  btn.className = 'mock-button';
  const label = document.createElement('span');
  label.className = 'mock-button-label';
  btn.appendChild(label);
  buttonEls[index] = { btn, label };

  btn.addEventListener('pointerdown', () => {
    btn.classList.add('pressed');
    sendNote(index, 127);
  });
  const release = () => btn.classList.remove('pressed');
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
  return btn;
}

function buildFader() {
  const wrap = document.createElement('div');
  wrap.className = 'mock-fader';
  const track = document.createElement('div');
  track.className = 'mock-fader-track';
  const handle = document.createElement('div');
  handle.className = 'mock-fader-handle';
  track.appendChild(handle);
  wrap.appendChild(track);
  const label = document.createElement('div');
  label.className = 'mock-label';
  label.textContent = 'Master Zoom';
  wrap.appendChild(label);
  faderEls = { handle, label };

  let dragging = false;
  const update = (clientY) => {
    const rect = track.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    sendCC(9, Math.round(t * 127));
  };
  track.addEventListener('pointerdown', (e) => { dragging = true; track.setPointerCapture(e.pointerId); update(e.clientY); });
  track.addEventListener('pointermove', (e) => { if (dragging) update(e.clientY); });
  track.addEventListener('pointerup', (e) => { dragging = false; try { track.releasePointerCapture(e.pointerId); } catch {} });

  return wrap;
}

function sendCC(number, value) {
  feedMessage({ type: 'cc', channel: LAYOUT[currentLayer].channel, number, value });
}
function sendNote(number, value) {
  feedMessage({ type: 'note-on', channel: LAYOUT[currentLayer].channel, number, value });
}
