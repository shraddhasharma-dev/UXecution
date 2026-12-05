# CHROMEWELL

A deliberately hostile cyberware-clinic onboarding portal. Eight screens, one
Deep Chrome, and a click engine that has been told to make onboarding "more
engaging".

Parody demo. Nothing is saved. No backend. All state lives in memory.

## Requirements

- Node.js 20.19+ or 22.12+ (Vite 8)
- npm

## Run

```bash
npm install
npm run dev
```

Vite prints a local URL (usually `http://localhost:5173`). If another project
already owns that port, use the next one:

```bash
npm run dev -- --port 5174
```

## Build

```bash
npm run build
npm run preview
```

`npm run build` writes a static site to `dist/`. Deploy that folder to Vercel,
Netlify, GitHub Pages, or any static host. There is no server-side runtime.

## The run

| # | Screen | What it does |
|---|--------|--------------|
| 1 | Name | Kinetic brick-name entry, Launch/Erase glitch swap, Deep Chrome intrusion |
| 2 | Humanity | A chess "humanity check" against the clock |
| 3 | Consent | Fake 100% completion, blocking revisions, misplaced initials |
| 4 | Pawn Shop | Subscribe, upgrade, or sell something you need |
| 5 | Neural ID | Hold-to-lock pair dial with a lying slider |
| 6 | Checkout | A fan that scatters the total, hostile order controls |
| 7 | Exit | Zugzwang popup stack; threefold repetition unlocks a real Logout |
| 8 | Ending | The portal's final offer and a reboot |

## Debug URLs

Jump straight to a screen:

```text
http://localhost:5173/?screen=4
```

`?screen=` accepts `1`–`8`. Add `nostalemate=1` to disable the 60-second idle
stalemate:

```text
http://localhost:5173/?screen=7&nostalemate=1
```

The console API is exposed as `window.__CHROMEWELL__`:

```js
__CHROMEWELL__.screen          // current screen number
__CHROMEWELL__.state          // in-memory state
__CHROMEWELL__.rage()         // rage, stage, meltdowns, checkpoint
__CHROMEWELL__.setRage(65)    // jump to furious (triggers the stage)
__CHROMEWELL__.setRage(90)    // jump to meltdown
__CHROMEWELL__.addRage(10)    // nudge the meter
__CHROMEWELL__.hit(10)        // spend humanity
__CHROMEWELL__.reboot()       // reset the run
```

## Controls and fairness

- Mouse, trackpad, touch, and keyboard all work.
- `Tab` + `Enter` / `Space` always activate the focused control. Hostile
  elements may dodge pointer clicks, but keyboard activation is a legal bypass.
- Everything has a tell. The footer tooltip, the notation log, screen copy, and
  the tells on screens 6 and 7 are not decoration.
- 50 failed hostile clicks surface an "i give up" option. It costs humanity and
  advances the screen.
- 60 seconds of inactivity declares a stalemate and jumps to the ending, unless
  `nostalemate=1` is present.
- Threefold repetition of the same zugzwang popup unlocks the real Logout on
  screen 7.

## Deep Chrome

The mascot is not a decoration. `src/mascot/brain.js` tracks clicks, rapid
clicking, cursor shaking, idling, tab-away time, keyboard bypasses, hint
follows/ignores, context menus, copying, resizing, give-up clicks, screen time,
humanity, failures, and the current screen.

`src/mascot/rage.js` applies the data-driven rules in `copy.rage.rules` and
retaliates in stages:

- **Smug (0–30):** comments, watches, keeps score.
- **Irritated (30–60):** shakes the UI, clears a field, hijacks the cursor,
  enlarges the speech bubble.
- **Furious (60–85):** cracked-glass overlay, growing mascot, fake
  "CHROMEWELL has stopped responding" dialog, removes a Humanity piece, and
  remounts the current screen (current-screen progress only).
- **Meltdown (85–100):** red pulse, GSAP glitch, fake recovery log, Matter.js
  collapse of the page, then a playable BREAKOUT recovery sequence. Clearing
  the bricks restores the last checkpoint, sets rage back to ~20, and removes
  15 Humanity.

Meltdowns are capped at three per run. The third offers a skip immediately, and
a late skip appears if a recovery takes too long. Checkpoints are written when
each screen mounts, so a meltdown never sends you back to the start unless the
start is genuinely your last checkpoint.

The HUD `RAGE` pill shows the current value and stage. `SND ON` / `SND OFF`
toggles the synthesized WebAudio effects.

## Reduced motion

`prefers-reduced-motion: reduce` replaces shakes, flashes, cursor hijacks, and
glitch slices with static overlays. The recovery game remains playable, and the
flash rate is kept under three per second. Hostile clicks use a short delay
instead of dodging for users who request reduced motion.

## Structure

```text
src/
  main.js             router, checkpoints, hostile/rage hooks
  copy.js             all dialogue, tells, hostile config, rage rules
  state.js            in-memory state and event bus
  hud.js              HUD, nav, humanity, rage pill, sound toggle
  mascot.js           Deep Chrome's face and speech bubble
  mascot/brain.js     behavioural signal tracker
  mascot/rage.js      rage stages, retaliation, meltdown, breakout
  fx/hostile.js       hostile click personalities
  fx/physics.js       Matter.js helpers and collapseAll()
  fx/sfx.js           synthesized WebAudio
  screens/01..08.js   one module per screen, each with mount/unmount
  styles/             base, corruption, screens, rage
```

Every screen exports `mount(root, api)` and `unmount()`. Hostile assignments
live in `copy.hostile`; screens do not scatter their own click-engine config.
