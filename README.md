# X-Touch Mini — Visualizer

A browser-based visual instrument: your Behringer X-Touch Mini drives a
live generative visualization via the Web MIDI API. The app ships three
scenes today — **Sacred Geometry** (Flower of Life, Metatron's Cube,
Yantra triangles, golden spiral, particle field), **Tree** (a procedural
branching tree with seasons, weather and wildlife), and **Fractal
Explorer** (a live Mandelbrot/Julia renderer with Burning Ship/Tricorn
variants and multiple coloring algorithms) — switchable from the **Scene**
dropdown in the top bar, with more scenes straightforward to add (see
"Scenes" below). No build step, no install — it's plain HTML/CSS/JS.

## Running it

Web MIDI requires `http://` or `https://`, not `file://`. Use **Chrome**
— confirmed working with a real X-Touch Mini on Windows. Firefox ships a
Web MIDI implementation too, but in practice it did not deliver any
messages from this device even once Chrome worked fine, so treat it as
unsupported for now; Safari has no Web MIDI support at all.

**Windows also needs Behringer's official X-Touch Mini driver installed**
(from Behringer's support page for this product) — without it, Windows
shows the device as a named MIDI port but no data actually comes through,
which looks identical to a connection failure.

```
python -m http.server 8080
```

or `npx serve .`, then open `http://localhost:8080/` in Chrome and allow
the MIDI permission prompt. Plug in the X-Touch Mini first.

## Why "MIDI Learn" instead of a fixed mapping

The exact CC/note numbers the X-Touch Mini sends depend on how it's
configured (Standard vs MC mode, encoders set to absolute vs relative in
X-Touch Editor) — a hardcoded mapping could easily be wrong for your unit.
Instead:

1. Open the **MIDI Monitor** tab to watch raw incoming messages.
2. Click **Learn** next to any control in the Layer A / Layer B tabs, then
   move/press the physical control — it binds instantly.
3. If a knob jumps or runs away instead of tracking smoothly, your encoder
   is likely in *relative* mode — click the `abs`/`rel` button next to it.

Mappings persist in `localStorage`. **Default Mapping** fills in a
best-effort guess for a factory-standard-mode unit (channel 1 = Layer A,
channel 2 = Layer B, encoders → CC1-8, fader → CC9, buttons → notes 0-15)
— treat it as a starting point to verify, not a guarantee.

No hardware handy? Press **V** (or the "Virtual Controller" button) for an
on-screen mock X-Touch Mini that drives the exact same code path.

## Scenes

A scene is a self-contained module under `src/scenes/` that defines what
the 8+8 encoders, fader, and 16+16 buttons *mean* and how to render a
frame. The control-ID surface itself (`A1-A8`, `B1-B8`, `FADER`, `TA1-16`,
`TB1-16`) and the raw MIDI mapping are global and scene-independent — only
each ID's param definition and render effect change per scene. By
convention Layer A is scene-specific "Form" and Layer B stays the same
generic "Hue / Hue Spread / Saturation / Brightness / Glow / Trails / Fill
Opacity / Vignette" shape across every scene, buttons `TB9-16` are the same
generic post-FX toggles (chromatic aberration, scanlines, glitch, bloom,
mirror-4x, pulse-sync, auto hue cycle, screen shake) reused via
`src/post-fx.js`, and the fader is always Master Zoom.

MIDI bindings, presets, and playlists all carry across scene switches.
Each scene persists its own values/toggles separately in `localStorage`
(so switching scenes and back doesn't lose either one's state), and each
saved preset remembers which scene it belongs to — loading one switches to
that scene automatically.

To add a new scene: write `src/scenes/<id>.js` exporting a `scene` object
shaped like the existing ones (`continuousParams`, `faderParam`,
`toggleParams`, `render(...)`, `resetTrails(...)`, `onMomentary(...)`,
`statusLabel(...)` — see `src/scenes/tree.js` for a fully-worked example),
then register it in `src/scenes/index.js`.

## Why Layer A and Layer B are both always "live"

The hardware's Layer button just switches *which MIDI channel* everything
transmits on — it doesn't tell the computer which layer is active. So
rather than trying to track a hardware mode we can't directly observe,
each control is learned independently per layer: turning knob 1 while the
device shows Layer A binds to control `A1`; pressing Layer and turning the
same physical knob 1 binds to a separate control `B1`. Both stay bound
and both affect the visualization simultaneously — the Layer button just
lets 8 physical knobs reach 16 parameters.

This holds per scene (each scene defines its own 49 control meanings); for
**Sacred Geometry**:

- **Layer A (8 encoders + 16 buttons) → Form.** Rotation speed, petal/ring
  symmetry, scale, line width, recursion depth, organic distortion, pulse
  speed; buttons toggle which geometric layers are drawn (Flower of Life,
  Seed of Life, Metatron's Cube, Yantra triangles, Vesica Piscis, outer
  polygon/star, golden spiral, particle field) plus structural FX
  (kaleidoscope mirror, symmetry doubling, invert, freeze, reverse,
  background grid, strobe, reset).
- **Layer B (8 encoders + 16 buttons) → Color / Energy.** Hue, hue
  spread, saturation, brightness, glow, trails, fill opacity, vignette;
  buttons 1-8 pick one of 8 color palettes (Sacred Gold, Cosmic Violet,
  Ocean, Fire, Mono, Rainbow, Neon, Pastel), buttons 9-16 toggle post FX
  (chromatic aberration, scanlines, glitch, bloom, mirror-4x, pulse-sync,
  auto hue cycle, screen shake).
- **Fader → Master Zoom**, independent of layer.

...and for **Tree**:

- **Layer A → Form.** Sway speed, branch spread/levels/count, scale,
  branch width, taper, wiggle; buttons toggle which layers are drawn
  (leaves, blossoms, fruit, roots, grass/ground, sky, falling leaves,
  fireflies) plus FX (mirror symmetry, double canopy, invert, freeze,
  night mode, growth rings, strobe, reset/regrow).
- **Layer B → Color**, same shape as Sacred Geometry's; buttons 1-8 pick a
  season/mood (Spring, Summer, Autumn, Winter, Cherry Blossom, Moonlit,
  Monochrome, Fantasy), buttons 9-16 are the same post FX as above.
- **Fader → Master Zoom.**

...and for **Fractal Explorer**:

- **Layer A → Form.** Auto-zoom speed, iteration count, exponent (power
  2-6, continuous — morphs smoothly into "multibrot" shapes), Julia blend
  (0 = Mandelbrot, 1 = Julia, anywhere between continuously morphs the
  two), pan drift speed X/Y, Julia seed (real/imaginary); buttons pick a
  coloring algorithm (smooth/renormalized coloring, orbit-trap coloring,
  Burning Ship variant, Tricorn/Mandelbar variant, crosshair, edge glow,
  color-by-escape-angle, stripe-average shading) plus FX (mirror
  horizontally/vertically, invert, freeze, reverse zoom, axis gridlines,
  strobe, reset view).
- **Layer B → Color**, same shape as the others except B7 is "Band Width"
  (iteration-to-color band repeat rate) instead of Fill Opacity, which
  doesn't apply to a full-raster scene; buttons 1-8 pick a coloring palette
  (Classic, Fire, Electric, Grayscale, Psychedelic, Ocean, Candy, Inferno),
  buttons 9-16 are the same post FX as above.
- **Fader → Master Zoom** — here it's literal: it directly zooms the view.

Fractal Explorer is a CPU raster renderer (no WebGL), so it computes at a
reduced internal resolution and scales up rather than iterating every
screen pixel at full res — full-res per-pixel escape-time iteration in
plain JS can't hold 60fps. The default exponent (2) uses a fast
direct-multiplication inner loop with no transcendental calls per
iteration; dialing in any other exponent falls back to a slower polar-form
loop, and Orbit Trap/Stripe Shading add their own per-iteration cost — a
deliberate quality/performance tradeoff, most noticeable at high iteration
counts.

Encoder push-clicks and LED feedback are sent back to the hardware when a
MIDI output is selected. **Confirmed on real hardware: encoder ring
feedback works; button LED feedback does not** — in Standard mode the
X-Touch Mini's buttons appear to be input-only. Host-controlled button
LEDs are a Mackie Control (MC) protocol feature (DAWs use them to mirror
mute/solo/record state); switching the device to MC mode to get that
would mean an entirely different message scheme for everything else
(encoder addressing, channel-strip-specific button assignments, no
generic Learn equivalent), so this app intentionally stays in
Standard-mode territory and treats the on-screen panel as the visual
source of truth for toggle state instead.

## Files

- `index.html`, `style.css` — layout/theme
- `src/state.js` — live values/toggles, scene switching, mapping + persistence
- `src/scenes/index.js` — scene registry
- `src/scenes/sacred-geometry.js`, `src/scenes/tree.js`, `src/scenes/fractal.js` — the scenes themselves (param/toggle definitions + rendering)
- `src/post-fx.js` — shared post-processing FX toolkit used by every scene
- `src/math.js` — shared param normalization math
- `src/midi.js` — Web MIDI I/O, parsing, Learn, LED feedback
- `src/mock-controller.js` — on-screen virtual controller (testing/no-hardware fallback)
- `src/geometry.js` — thin rendering orchestrator (owns the scratch canvas, dispatches to the active scene)
- `src/presets.js` — presets/playlists (scene-aware snapshots)
- `src/ui.js`, `src/app.js` — panel wiring, scene switcher, animation loop
