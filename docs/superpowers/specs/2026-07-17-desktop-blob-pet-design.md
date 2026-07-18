# Desktop Blob Pet — Design

## Summary

A small ambient desktop companion for Windows: a chibi-style armored miniature (revised from
the original marble/blob design after user feedback) that lives on top of the desktop, wanders
around slowly, occasionally flies with boot thrusters, reacts when clicked or dragged, and
subtly shifts mood based on which app you have focused (more energetic while coding, calmer
otherwise). Inspired by the VS Code Pets extension, but running over the whole desktop instead
of inside the editor. Movement is deliberately slow and sparse so the pet never feels like a
screen distraction.

## Goals

- Feel alive and ambient without being intrusive or blocking interaction with other apps/windows.
- Simple, satisfying direct interaction: click to get a happy reaction, drag to reposition.
- Subtle awareness of what you're doing (coding vs. browsing vs. idle) without reading any
  window content — only the focused app/process name.
- Runs automatically at login and stays out of the way (low resource use, click-through by default).

## Non-goals

- No window/taskbar climbing (Shimeji-style edge interaction) — free roam only.
- No webcam-based tracking.
- No mini-games, feeding mechanics, or other extended interaction systems.
- No cross-platform support — Windows only for v1.
- No installer/auto-updater — a portable `.exe` plus a Startup-folder shortcut is sufficient.

## Tech stack

**Electron** (Node.js + HTML/CSS/SVG), chosen over Python+PySide6 and native C#/WPF because the
core problem — a squishy, animated blob with personality — is fundamentally a CSS/SVG animation
problem, which is Electron's strength. Packaging and login auto-start are also straightforward
with `electron-builder`.

## Architecture

### Overlay window

- Frameless, transparent, always-on-top `BrowserWindow` covering the primary display.
- Click-through by default via `setIgnoreMouseEvents(true, { forward: true })`; the small
  hit-region around the blob's current position is toggled interactive on each animation frame
  so only the blob itself can be clicked or dragged — everything else passes clicks through to
  whatever is underneath.

### Blob character (renderer)

- Rendered as an animated SVG sprite with states: `idle`, `walk`, `sit`, `sleep`, `happy`
  (click reaction), `held` (being dragged), and a subtle `energetic`/`calm` mood modifier
  layered on top of `idle`/`walk`.
- Squish-and-stretch style animation via CSS transitions/keyframes driven by the state machine.

### Behavior state machine (renderer)

Default ambient loop:
1. Pick a random point along the bottom of the screen.
2. Walk there (squish animation).
3. Pause: sit, idle-breathe, or occasionally "look around" for a random duration.
4. Repeat.

Mood modifier (`energetic` / `calm` / `neutral`) is applied on top of this loop based on the
current focused-app bucket, biasing animation speed/frequency rather than replacing the loop.

### Focused-app detection (main process)

- Polls the active window via the `active-win` npm package every ~2 seconds.
- Buckets the result into `coding` (VS Code, terminals, JetBrains IDEs, etc.), `browser`, or
  `other/idle`, and sends the bucket to the renderer via IPC.
- Only ever inspects the app/process name — never window titles or content.
- If detection fails for any reason (permissions, API error), the app logs the failure once and
  falls back to `neutral` mood permanently for that session — ambient wandering continues
  unaffected, and the overlay never crashes because of this.

### Interaction

- **Click** on the blob → `happy` bounce/squish animation + a short chirp sound effect.
- **Drag** on the blob → follows the cursor in a `held` pose; releasing resumes normal wandering
  from the drop point.
- **Sound**: a handful of short local sound effects (click/chirp, maybe a landing sound) played
  from the renderer. Mutable via the tray menu.
- **System tray icon**: right-click menu with `Mute/Unmute`, `Pause/Resume` (freezes the blob in
  place, still visible), and `Quit`.

### Persistence

- Last screen position and mute setting are saved to a local JSON file via `electron-store`, so
  the blob resumes near where it left off and mute state survives restarts.

### Startup & packaging

- Built as a portable Windows `.exe` via `electron-builder` (no installer/auto-updater).
- A shortcut to that `.exe` is placed in the Windows Startup folder
  (`shell:startup`) so it launches silently at login.

## Data flow

```
active-win poll (main, every ~2s)
        │
        ▼
  app bucket (coding/browser/other)
        │  IPC
        ▼
  mood modifier (renderer)
        │
        ▼
  behavior state machine  ──consumes──▶  SVG animation state
        ▲
        │ click / drag events (renderer, direct DOM)
   user interaction
```

## Error handling

- `active-win` failures: caught, logged once, mood permanently falls back to `neutral` for the
  session; ambient wandering is unaffected.
- Sound playback failures (missing/corrupt asset): caught and ignored silently — visuals never
  depend on audio succeeding.
- Persistence read/write failures: caught; falls back to an in-memory default position/mute
  state for that session rather than crashing on startup.

## Testing plan

Automated:
- Unit tests for the pure behavior-state-machine logic (state transitions, timing/duration
  ranges) and for the app-name → mood-bucket classification function. These are the only
  meaningfully pure/testable pieces of the system.

Manual checklist (visual/interactive parts aren't practical to automate):
- Overlay is transparent and click-through everywhere except the blob.
- Blob walks, pauses, idles, and occasionally looks around on its own.
- Click triggers the happy reaction + sound; drag follows the cursor and releases cleanly.
- Tray menu: mute/unmute, pause/resume, and quit all work.
- Mood visibly shifts when switching focus to a coding app vs. a browser vs. other apps.
- Position and mute state persist across a restart.
- App auto-launches after a full Windows reboot via the Startup-folder shortcut.
