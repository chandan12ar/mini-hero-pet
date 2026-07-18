# Mini Hero Pet

A tiny chibi armored hero who lives on your Windows desktop. He strolls along the bottom
of your screen, sits and daydreams, occasionally fires up his boot thrusters to fly to a
new spot — and he pays attention to what you're doing: he gets a little livelier when
you're coding and calms down when you're not.

He's deliberately small, slow, and quiet. He never blocks your clicks, never steals focus,
and never makes a sound unless you ask him to.

## Screenshots

Standing guard at the bottom of the desktop:

![Standing on the desktop](screenshots/standing-on-desktop.png)

Thrusters on — flying to a new spot:

![Flying over the desktop](screenshots/flying-over-desktop.png)

He floats above your apps without ever blocking them:

![Hovering over the browser](screenshots/hovering-over-browser.png)

## Features

- **Lives on the desktop, not in it** — a transparent, click-through overlay. Your clicks
  pass straight through to whatever is underneath, except when you touch the pet himself.
- **Ambient behavior** — walks, sits, idles, looks around, and (rarely) flies with glowing
  thruster flames. Driven by a simple state machine with calm, randomized pacing.
- **Aware of your focus** — livelier while a coding app (VS Code, terminals, JetBrains
  IDEs…) is focused, calmer during browsing or anything else. Only the focused app's
  process *name* is read — never window titles or contents.
- **Interactive** — click and hold to pick him up (he dangles), drag him anywhere, release
  and he does a little bounce. He remembers where you left him.
- **System tray controls** — Mute/Unmute (sound is off by default), Pause/Resume, Quit.
- **Zero assets** — the character is inline SVG, sounds are synthesized with Web Audio,
  the tray icon is an embedded PNG. Nothing to download at runtime.

## Requirements

- Windows 10/11
- [Node.js](https://nodejs.org/) ≥ 18 (only for building; the packaged exe is standalone)

## Run from source

```bash
git clone https://github.com/<your-username>/mini-hero-pet.git
cd mini-hero-pet
npm install
npm start
```

## Run the tests

```bash
npm test
```

## Build the portable exe

```bash
npm run build
```

This produces `dist/MiniHeroPet.exe` — a single portable executable, no installer needed.

> **Note:** if the build fails while extracting `winCodeSign` with a symlink error, either
> enable Windows Developer Mode or keep `signAndEditExecutable: false` in `package.json`
> (already set) — personal builds don't need code signing.

## Install on any desktop (auto-start at login)

1. Copy `dist/MiniHeroPet.exe` anywhere on the target machine (e.g. `C:\Tools\`).
2. Press `Win+R`, type `shell:startup`, press Enter.
3. Put a shortcut to `MiniHeroPet.exe` in that folder.

He'll appear a few seconds after every login.

On your own dev machine you can do the same in one step:

```bash
npm run install-startup
```

**Uninstall:** quit him from the tray, delete the shortcut from `shell:startup`, delete
the exe. Saved settings live in `%APPDATA%\mini-hero-pet\` if you want to remove those too.

## Controls

| Action | Result |
|---|---|
| Click + hold on the pet | Picks him up (he dangles) |
| Drag | Carries him anywhere on screen |
| Release | Happy bounce; position is remembered |
| Tray → Mute/Unmute | Toggles the (synthesized, tiny) sound effects |
| Tray → Pause/Resume | Freezes/unfreezes his wandering |
| Tray → Quit | Exits the app |

## How it works

Electron app with a transparent always-on-top window covering the screen. The main process
polls the focused window (via `active-win`), classifies the exe name into a mood, and sends
it to the renderer over IPC. The renderer runs a pure, unit-tested state machine that picks
what he does next and how long it lasts, and CSS keyframes animate the SVG character —
including a three-phase flight (take off → glide → land).

See [docs/design.md](docs/design.md) for the full architecture.

## License

[MIT](LICENSE)
