# Mini Hero Pet — Design

A tiny chibi armored hero that lives on top of your Windows desktop. He wanders slowly,
sits and idles most of the time, occasionally lifts off with boot thrusters and glides to
a new spot, and reacts when you click or drag him. He subtly changes energy based on the
app you have focused — livelier while you code, calmer otherwise. Movement is deliberately
slow and sparse so he never feels like a screen distraction.

## Architecture

The app is a single Electron process pair:

- **Main process** (`src/main/`)
  - `main.js` — creates a frameless, transparent, always-on-top `BrowserWindow` covering
    the primary display. The window is click-through by default
    (`setIgnoreMouseEvents(true, { forward: true })`); the renderer toggles interactivity
    only while the cursor is over the pet, so everything else on screen behaves normally.
  - `activeWindowMonitor.js` — polls the focused window every 2s via `active-win`, derives
    the exe name from the owner path, and maps it to a mood through `shared/moodBucket.js`.
    Only the process name is inspected — never window titles or content. On any failure it
    falls back to neutral mood permanently for the session.
  - `tray.js` — system tray icon (embedded base64 PNG) with Mute/Unmute, Pause/Resume, Quit.
  - `store.js` — persists last position and mute state via `electron-store`, with an
    in-memory fallback if the store is unavailable. Sound is muted by default.

- **Renderer** (`src/renderer/`)
  - `index.html` — the character as an inline SVG: chibi proportions, red/gold armor
    gradients, glowing eyes and arc reactor, articulated limb groups, hidden thruster flames.
  - `styles.css` — all animation: walk-cycle limb swings, idle breathing, sit crouch,
    head-turn, hover bob with flame flicker, happy bounce, held dangle.
  - `stateMachine.js` — pure logic (unit-tested): picks the next ambient state
    (walk 25% / sit 30% / idle 27% / look around 14% / fly 4%), computes mood-scaled
    durations, and picks walk targets.
  - `renderer.js` — drives the loop: applies states, animates `left`/`bottom` via CSS
    transitions, runs the three-phase flight (take off → glide → land), and handles
    click/drag interaction.
  - `sound.js` — short synthesized Web Audio tones (pop, chirp, thruster whoosh); no
    audio assets.

- **Shared** (`src/shared/moodBucket.js`) — pure, unit-tested classification of exe names
  into coding / browser / other buckets, mapped to energetic / neutral / calm moods that
  scale animation pacing.

## Data flow

```
active-win poll (main, every 2s)
        │
        ▼
  exe name → bucket → mood ──IPC 'mood-change'──▶ renderer pacing
                                                      │
                          state machine ──▶ SVG animation classes
                                                      ▲
                                     click / drag events (DOM)
```

## Testing

`npm test` runs the Node built-in test runner over `tests/` — pure-logic coverage for the
state machine (state distribution, durations, walk targets) and mood bucketing
(classification, case-insensitivity, invalid input). Visual/interactive behavior is
verified manually.
