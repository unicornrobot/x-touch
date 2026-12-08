import { store, norm01 } from './state.js';
import {
  initMidi, subscribeMidi, listInputs, listOutputs, selectInput, selectOutput,
  startLearn, cancelLearn, midi, sendAllToggleFeedback, sendAllEncoderFeedback, setBindingMode,
  sendEncoderFeedback, sendToggleFeedback,
} from './midi.js';
import { mountMockController } from './mock-controller.js';
import { presetStore } from './presets.js';

const rowRegistry = new Map(); // controlId -> {barEl, valueEl, bindEl}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmt(v) {
  if (Math.abs(v) >= 100) return v.toFixed(0);
  if (Math.abs(v) >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

function bindingLabel(id) {
  const b = store.mapping[id];
  if (!b) return 'unbound';
  const kind = b.type === 'cc' ? 'CC' : b.type === 'note' ? 'Note' : 'PB';
  return `${kind} ch${b.channel} #${b.number}${b.mode === 'relative' ? ' (rel)' : ''}`;
}

function buildEncoderRow(p) {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `
    <div class="row-head">
      <span class="row-name">${p.name}</span>
      <button class="learn-btn" data-id="${p.id}">Learn</button>
    </div>
    <div class="row-bar"><div class="row-bar-fill"></div></div>
    <div class="row-foot">
      <span class="bind-label"></span>
      <span class="row-value"></span>
      <button class="mode-btn" data-id="${p.id}" title="toggle relative/absolute">abs</button>
    </div>`;
  const barFill = row.querySelector('.row-bar-fill');
  const valueEl = row.querySelector('.row-value');
  const bindEl = row.querySelector('.bind-label');
  const modeBtn = row.querySelector('.mode-btn');

  const refresh = () => {
    const t = norm01(p, store.values[p.id]);
    barFill.style.width = `${Math.max(0, Math.min(100, t * 100))}%`;
    valueEl.textContent = fmt(store.values[p.id]);
    bindEl.textContent = bindingLabel(p.id);
    const b = store.mapping[p.id];
    modeBtn.textContent = b?.mode === 'relative' ? 'rel' : 'abs';
    modeBtn.style.visibility = b ? 'visible' : 'hidden';
  };
  refresh();
  rowRegistry.set(p.id, { el: row, refresh, flash: () => flashRow(row) });

  row.querySelector('.learn-btn').onclick = (e) => {
    e.stopPropagation();
    armLearn(p.id, row.querySelector('.learn-btn'));
  };
  modeBtn.onclick = (e) => {
    e.stopPropagation();
    const b = store.mapping[p.id];
    if (!b) return;
    setBindingMode(p.id, b.mode === 'relative' ? 'absolute' : 'relative');
    refresh();
  };
  return row;
}

function buildToggleRow(t) {
  const row = document.createElement('div');
  row.className = 'row row-toggle';
  row.innerHTML = `
    <div class="row-head">
      <span class="pill"></span>
      <span class="row-name">${t.name}</span>
      <button class="learn-btn" data-id="${t.id}">Learn</button>
    </div>
    <div class="row-foot"><span class="bind-label"></span></div>`;
  const pill = row.querySelector('.pill');
  const bindEl = row.querySelector('.bind-label');

  const refresh = () => {
    pill.classList.toggle('on', !!store.toggles[t.id]);
    bindEl.textContent = bindingLabel(t.id);
  };
  refresh();
  rowRegistry.set(t.id, { el: row, refresh, flash: () => flashRow(row) });

  row.addEventListener('click', (ev) => {
    if (ev.target.closest('.learn-btn')) return;
    store.pressToggle(t.id);
  });
  row.querySelector('.learn-btn').onclick = (e) => {
    e.stopPropagation();
    armLearn(t.id, row.querySelector('.learn-btn'));
  };
  return row;
}

function flashRow(row) {
  row.classList.add('flash');
  setTimeout(() => row.classList.remove('flash'), 160);
}

function armLearn(controlId, btn) {
  btn.textContent = 'Move / press control…';
  btn.classList.add('learning');
  const stop = subscribeMidi((evt) => {
    if (evt.type === 'learned' && evt.id === controlId) {
      btn.textContent = 'Learn';
      btn.classList.remove('learning');
      stop();
      // The control is newly bound to a raw CC/note it's never seen before -
      // push the app's current value/state onto it immediately rather than
      // waiting for the next physical move to resync.
      if (store.paramById(controlId)) sendEncoderFeedback(controlId);
      else sendToggleFeedback(controlId);
    }
  });
  startLearn(controlId);
  setTimeout(() => {
    if (midi.learning === controlId) {
      cancelLearn();
      btn.textContent = 'Learn';
      btn.classList.remove('learning');
      stop();
    }
  }, 8000);
}

function groupRows(container, items, builder) {
  const byGroup = new Map();
  for (const it of items) {
    if (!byGroup.has(it.group)) byGroup.set(it.group, []);
    byGroup.get(it.group).push(it);
  }
  for (const [group, list] of byGroup) {
    const h = document.createElement('div');
    h.className = 'group-label';
    h.textContent = group;
    container.appendChild(h);
    for (const it of list) container.appendChild(builder(it));
  }
}

let panelSubscribed = false;

// Rebuildable: called once at startup and again every time the active scene
// changes, since each scene has its own param/toggle definitions (same
// A1-A8/B1-B8/FADER/TA1-16/TB1-16 ids, different meaning).
export function buildPanel() {
  const faderRow = document.getElementById('fader-row');
  const rowsAEnc = document.getElementById('rows-A-enc');
  const rowsATog = document.getElementById('rows-A-tog');
  const rowsBEnc = document.getElementById('rows-B-enc');
  const rowsBTog = document.getElementById('rows-B-tog');

  faderRow.innerHTML = '';
  rowsAEnc.innerHTML = '';
  rowsATog.innerHTML = '';
  rowsBEnc.innerHTML = '';
  rowsBTog.innerHTML = '';
  rowRegistry.clear();

  faderRow.appendChild(buildEncoderRow(store.faderParam()));
  groupRows(rowsAEnc, store.continuousParams().filter(p => p.layer === 'A'), buildEncoderRow);
  groupRows(rowsATog, store.toggleParams().filter(t => t.layer === 'A'), buildToggleRow);
  groupRows(rowsBEnc, store.continuousParams().filter(p => p.layer === 'B'), buildEncoderRow);
  groupRows(rowsBTog, store.toggleParams().filter(t => t.layer === 'B'), buildToggleRow);

  if (!panelSubscribed) {
    panelSubscribed = true;
    store.subscribe((evt) => {
      if (evt.type === 'value' || evt.type === 'toggle') {
        rowRegistry.get(evt.id)?.refresh();
        rowRegistry.get(evt.id)?.flash();
      } else if (evt.type === 'momentary') {
        rowRegistry.get(evt.id)?.flash();
      } else if (evt.type === 'mapping' || evt.type === 'mapping-bulk' || evt.type === 'scene-reset') {
        for (const r of rowRegistry.values()) r.refresh();
      } else if (evt.type === 'scene') {
        buildPanel();
      }
    });
  }
}

// Small <select> (markup lives in index.html's #topbar) for switching
// between registered scenes (see src/scenes/index.js).
export function buildSceneSwitcher() {
  const sel = document.getElementById('scene-select');
  if (!sel) return;
  const render = () => {
    sel.innerHTML = store.listScenes().map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
    sel.value = store.sceneId;
  };
  render();
  sel.onchange = () => store.setScene(sel.value);
  store.subscribe((evt) => {
    if (evt.type === 'scene') render();
  });
}

// ---- settings tab: devices, status, buttons ----

export function buildSettingsTab() {
  const inSel = document.getElementById('midi-in');
  const outSel = document.getElementById('midi-out');
  const status = document.getElementById('midi-status');

  function refreshDevices() {
    const ins = listInputs();
    const outs = listOutputs();
    inSel.innerHTML = '<option value="">— none —</option>' + ins.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
    outSel.innerHTML = '<option value="">— none —</option>' + outs.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
    const xtouchIn = ins.find(d => /x-touch|xtouch/i.test(d.name));
    const xtouchOut = outs.find(d => /x-touch|xtouch/i.test(d.name));
    if (xtouchIn) { inSel.value = xtouchIn.id; selectInput(xtouchIn.id); }
    if (xtouchOut) { outSel.value = xtouchOut.id; selectOutput(xtouchOut.id); }
  }

  function refreshInputStatus() {
    const input = midi.input;
    if (!input) { status.textContent = 'No input selected'; status.className = 'status-dot'; return; }
    status.textContent = `In: ${input.name} (${input.state}/${input.connection})`;
    status.className = input.connection === 'open' ? 'status-dot ok' : 'status-dot bad';
  }

  subscribeMidi((evt) => {
    if (evt.type === 'ready') { status.textContent = 'MIDI ready'; status.className = 'status-dot ok'; refreshDevices(); }
    if (evt.type === 'unsupported') { status.textContent = 'Web MIDI unsupported — use Chrome'; status.className = 'status-dot bad'; }
    if (evt.type === 'error') { status.textContent = 'MIDI error — see console'; status.className = 'status-dot bad'; console.error(evt.error); }
    if (evt.type === 'devices') refreshDevices();
    if (evt.type === 'input-selected') refreshInputStatus();
    if (evt.type === 'port-state' && evt.port === midi.input) refreshInputStatus();
  });

  inSel.onchange = () => selectInput(inSel.value);
  outSel.onchange = async () => { await selectOutput(outSel.value); sendAllToggleFeedback(); sendAllEncoderFeedback(); };

  document.getElementById('btn-default-map').onclick = () => {
    if (confirm('Overwrite current mappings with the best-effort default guess for Standard-mode X-Touch Mini?')) {
      store.applyDefaultGuessMapping();
      // Every control is now bound to a raw CC/note it may never have seen
      // a value for - push current app state onto all of them right away.
      sendAllToggleFeedback();
      sendAllEncoderFeedback();
    }
  };
  document.getElementById('btn-clear-map').onclick = () => {
    if (confirm('Clear all MIDI mappings?')) store.clearAllMappings();
  };

  const resetSceneBtn = document.getElementById('btn-reset-scene');
  const refreshResetSceneLabel = () => { resetSceneBtn.textContent = `Reset "${store.scene.name}" to Defaults`; };
  refreshResetSceneLabel();
  store.subscribe((evt) => { if (evt.type === 'scene') refreshResetSceneLabel(); });
  resetSceneBtn.onclick = () => {
    if (confirm(`Reset every control in "${store.scene.name}" back to its default value? (MIDI mapping is untouched.)`)) {
      store.resetSceneToDefaults();
    }
  };

  document.getElementById('btn-toggle-panel').onclick = togglePanel;
  document.getElementById('btn-toggle-mock').onclick = toggleMock;

  initMidi();
}

export function togglePanel() {
  document.getElementById('panel').classList.toggle('hidden');
}

export function toggleMock() {
  const root = document.getElementById('mock-root');
  const wasHidden = root.classList.contains('hidden');
  root.classList.toggle('hidden');
  if (wasHidden && !root.dataset.mounted) {
    mountMockController(root);
    root.dataset.mounted = '1';
  }
}

export function buildMidiLog() {
  const el = document.getElementById('midi-log');
  const addLine = (text, cls) => {
    const line = document.createElement('div');
    line.className = cls ? `log-line ${cls}` : 'log-line';
    line.textContent = text;
    el.prepend(line);
    while (el.children.length > 60) el.removeChild(el.lastChild);
  };
  subscribeMidi((evt) => {
    if (evt.type === 'message') {
      const m = evt.msg;
      addLine(`${m.type}  ch${m.channel}  #${m.number}  val${m.value}`);
    } else if (evt.type === 'unsupported') {
      addLine('Web MIDI is not supported in this browser — use Chrome.', 'log-warn');
    } else if (evt.type === 'error') {
      addLine(`MIDI error: ${evt.error?.message || evt.error}`, 'log-warn');
    } else if (evt.type === 'input-selected') {
      addLine(evt.input ? `Input selected: ${evt.input.name} (state=${evt.input.state}, connection=${evt.input.connection})` : 'Input cleared');
    } else if (evt.type === 'output-selected') {
      addLine(evt.output ? `Output selected: ${evt.output.name} (state=${evt.output.state}, connection=${evt.output.connection})` : 'Output cleared');
    } else if (evt.type === 'port-state') {
      addLine(`Port state changed: ${evt.port.name} -> state=${evt.port.state}, connection=${evt.port.connection}`);
    }
  });
}

// ---- presets / playlists ----

const expandedPlaylistIds = new Set();
const DEFAULT_STEP_SECONDS_FALLBACK = 8;

function sceneNameFor(sceneId) {
  const id = sceneId || 'sacred-geometry';
  return store.listScenes().find(s => s.id === id)?.name || id;
}

function buildPresetRow(preset) {
  const row = document.createElement('div');
  row.className = 'row preset-row';
  row.innerHTML = `
    <div class="row-head">
      <span class="row-name">${escapeHtml(preset.name)} <span class="muted">(${escapeHtml(sceneNameFor(preset.snapshot?.sceneId))})</span></span>
      <button class="mini-btn load-btn">Load</button>
      <button class="mini-btn update-btn" title="Overwrite with current look">Update</button>
      <button class="mini-btn rename-btn" title="Rename">Rename</button>
      <button class="mini-btn danger del-btn" title="Delete">✕</button>
    </div>`;
  row.querySelector('.load-btn').onclick = () => presetStore.loadPreset(preset.id);
  row.querySelector('.update-btn').onclick = () => {
    if (confirm(`Overwrite "${preset.name}" with the current look?`)) presetStore.overwritePreset(preset.id);
  };
  row.querySelector('.rename-btn').onclick = () => {
    const name = prompt('Rename preset', preset.name);
    if (name && name.trim()) presetStore.renamePreset(preset.id, name.trim().slice(0, 40));
  };
  row.querySelector('.del-btn').onclick = () => {
    if (confirm(`Delete preset "${preset.name}"?`)) presetStore.deletePreset(preset.id);
  };
  return row;
}

function buildPlaylistSteps(playlist) {
  const wrap = document.createElement('div');
  wrap.className = 'playlist-steps';

  playlist.steps.forEach((step, i) => {
    const preset = presetStore.presets.find((p) => p.id === step.presetId);
    const stepRow = document.createElement('div');
    stepRow.className = 'step-row';
    stepRow.innerHTML = `
      <span class="step-name">${i + 1}. ${preset ? escapeHtml(preset.name) : '(deleted preset)'}</span>
      <input class="step-duration" type="number" min="1" max="600" step="1" value="${step.duration}" title="seconds" />
      <button class="mini-btn up-btn" ${i === 0 ? 'disabled' : ''} title="Move up">↑</button>
      <button class="mini-btn down-btn" ${i === playlist.steps.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
      <button class="mini-btn danger rm-btn" title="Remove">✕</button>`;
    stepRow.querySelector('.step-duration').onchange = (e) => {
      presetStore.setStepDuration(playlist.id, i, Number(e.target.value) || DEFAULT_STEP_SECONDS_FALLBACK);
    };
    stepRow.querySelector('.up-btn').onclick = () => presetStore.moveStep(playlist.id, i, -1);
    stepRow.querySelector('.down-btn').onclick = () => presetStore.moveStep(playlist.id, i, 1);
    stepRow.querySelector('.rm-btn').onclick = () => presetStore.removeStep(playlist.id, i);
    wrap.appendChild(stepRow);
  });

  const addRow = document.createElement('div');
  addRow.className = 'step-add-row';
  const hasPresets = presetStore.presets.length > 0;
  const options = presetStore.presets.map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
  addRow.innerHTML = `
    <select class="add-preset-select" ${hasPresets ? '' : 'disabled'}>${hasPresets ? options : '<option>(no presets saved yet)</option>'}</select>
    <button class="mini-btn add-step-btn" ${hasPresets ? '' : 'disabled'}>+ Add step</button>`;
  addRow.querySelector('.add-step-btn').onclick = () => {
    const id = addRow.querySelector('.add-preset-select').value;
    if (id) presetStore.addStep(playlist.id, id, DEFAULT_STEP_SECONDS_FALLBACK);
  };
  wrap.appendChild(addRow);
  return wrap;
}

function buildPlaylistRow(playlist) {
  const row = document.createElement('div');
  row.className = 'row playlist-row';
  const playing = presetStore.playback?.playlistId === playlist.id;
  const paused = playing && presetStore.playback.paused;
  const expanded = expandedPlaylistIds.has(playlist.id);
  const n = playlist.steps.length;
  row.innerHTML = `
    <div class="row-head">
      <span class="row-name">${escapeHtml(playlist.name)} <span class="muted">(${n} step${n === 1 ? '' : 's'})</span></span>
      <button class="mini-btn play-btn" ${n ? '' : 'disabled'}>${!playing ? '▶ Play' : (paused ? '▶ Resume' : '⏸ Pause')}</button>
      <button class="mini-btn stop-btn" ${playing ? '' : 'disabled'} title="Stop">⏹</button>
      <button class="mini-btn edit-btn">${expanded ? 'Hide' : 'Edit'}</button>
      <button class="mini-btn danger del-btn" title="Delete">✕</button>
    </div>`;
  row.querySelector('.play-btn').onclick = () => {
    if (!playing) presetStore.play(playlist.id);
    else if (paused) presetStore.resume();
    else presetStore.pause();
  };
  row.querySelector('.stop-btn').onclick = () => presetStore.stop();
  row.querySelector('.edit-btn').onclick = () => {
    if (expanded) expandedPlaylistIds.delete(playlist.id);
    else expandedPlaylistIds.add(playlist.id);
    renderPresetsTab();
  };
  row.querySelector('.del-btn').onclick = () => {
    if (confirm(`Delete playlist "${playlist.name}"?`)) presetStore.deletePlaylist(playlist.id);
  };

  if (playing) {
    const step = playlist.steps[presetStore.playback.stepIndex];
    const preset = presetStore.presets.find((p) => p.id === step?.presetId);
    const info = document.createElement('div');
    info.className = 'row-foot';
    info.innerHTML = `<span>Now: ${preset ? escapeHtml(preset.name) : '—'} (step ${presetStore.playback.stepIndex + 1}/${n})${paused ? ' · paused' : ''}</span>
      <button class="mini-btn prev-btn" style="margin-left:auto">⏮</button>
      <button class="mini-btn next-btn">⏭</button>`;
    info.querySelector('.prev-btn').onclick = () => presetStore.prev();
    info.querySelector('.next-btn').onclick = () => presetStore.next();
    row.appendChild(info);
  }

  if (expanded) row.appendChild(buildPlaylistSteps(playlist));
  return row;
}

function renderPresetsTab() {
  const presetList = document.getElementById('preset-list');
  presetList.innerHTML = '';
  if (!presetStore.presets.length) {
    presetList.innerHTML = '<p class="hint">No presets saved yet — dial in a look, then save it above.</p>';
  } else {
    for (const preset of presetStore.presets) presetList.appendChild(buildPresetRow(preset));
  }

  const playlistList = document.getElementById('playlist-list');
  playlistList.innerHTML = '';
  if (!presetStore.playlists.length) {
    playlistList.innerHTML = '<p class="hint">No playlists yet — create one, then add saved presets as steps.</p>';
  } else {
    for (const pl of presetStore.playlists) playlistList.appendChild(buildPlaylistRow(pl));
  }
}

export function buildPresetsTab() {
  const nameInput = document.getElementById('preset-name-input');
  const saveBtn = document.getElementById('btn-save-preset');
  const doSave = () => {
    const name = nameInput.value.trim().slice(0, 40) || `Preset ${presetStore.presets.length + 1}`;
    presetStore.savePreset(name);
    nameInput.value = '';
  };
  saveBtn.onclick = doSave;
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });

  const plNameInput = document.getElementById('playlist-name-input');
  const newPlBtn = document.getElementById('btn-new-playlist');
  const doCreate = () => {
    const name = plNameInput.value.trim().slice(0, 40) || `Playlist ${presetStore.playlists.length + 1}`;
    presetStore.createPlaylist(name);
    plNameInput.value = '';
  };
  newPlBtn.onclick = doCreate;
  plNameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') doCreate(); });

  presetStore.subscribe((evt) => {
    if (['presets-changed', 'playlists-changed', 'playback-step', 'playback-stopped', 'playback-paused', 'playback-resumed'].includes(evt.type)) {
      renderPresetsTab();
    }
  });

  renderPresetsTab();
}

export function setupTabs() {
  const tabs = document.querySelectorAll('.tab');
  tabs.forEach((tab) => {
    tab.onclick = () => {
      tabs.forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
    };
  });
}

export function setupKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
    if (e.key === 'h' || e.key === 'H') togglePanel();
    if (e.key === 'v' || e.key === 'V') toggleMock();
    // Quick "get me unstuck" recovery (e.g. Fractal Explorer zoomed/panned
    // into a featureless area) - fires whatever the active scene's own
    // TA16 "reset" button does, without needing to open the panel at all.
    if ((e.key === 'r' || e.key === 'R') && store.toggleDefById('TA16')?.momentary) {
      store.pressToggle('TA16');
    }

    // Playlist transport: Space play/pauses, arrows step prev/next. Skip
    // when a button has focus so Space still activates it normally instead
    // of double-firing (native keyup-click plus our own handler).
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space') {
      e.preventDefault();
      presetStore.togglePlayPause();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      presetStore.next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      presetStore.prev();
    }
  });
}
