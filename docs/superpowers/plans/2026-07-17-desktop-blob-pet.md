# Desktop Blob Pet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a small Windows Electron app that shows an animated blob creature living on top of the desktop — it wanders around, reacts to clicks/drags, subtly changes mood based on the focused app, and launches automatically at login.

**Architecture:** A transparent, click-through-except-near-the-blob, always-on-top Electron `BrowserWindow` renders an animated CSS/SVG-free blob (pure CSS shape) driven by a pure, unit-tested behavior state machine. The Electron main process polls the focused window via `active-win`, buckets it into a mood, and pushes that mood to the renderer over IPC. Position and mute state persist locally via `electron-store`. Packaged as a portable `.exe` with a Startup-folder shortcut for auto-launch.

**Tech Stack:** Electron (CommonJs, `nodeIntegration: true` / `contextIsolation: false` — safe here because the app only ever loads its own local files, never remote content), `active-win`, `electron-store`, `electron-builder`, Node's built-in `node:test` runner for unit tests.

## Global Constraints

- Windows only for v1 (per spec's non-goals).
- No window/taskbar climbing — free roam over the desktop only.
- No webcam tracking, no mini-games/feeding mechanics.
- No installer/auto-updater — portable `.exe` + Startup-folder shortcut only.
- `active-win` and `electron-store` must be installed at major version 8 (`^8.0.0`) — versions 9+ are ESM-only and will break `require()` in this CommonJS app.
- Sound effects are synthesized at runtime via the Web Audio API — no binary audio assets to source or ship.
- The tray icon is an embedded base64 PNG data URL — no binary icon assets to source or ship.

---

### Task 1: Project scaffolding & transparent click-through overlay window

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `src/main/main.js`
- Create: `src/renderer/index.html`
- Test: manual (see Step 5)

**Interfaces:**
- Produces: an `npm start` command that launches the Electron app; `mainWindow` module-level variable in `src/main/main.js` that later tasks extend.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "desktop-blob-pet",
  "version": "1.0.0",
  "description": "A small ambient desktop companion blob",
  "private": true,
  "main": "src/main/main.js",
  "engines": {
    "node": ">=18.0.0"
  },
  "scripts": {
    "start": "electron .",
    "test": "node --test tests/",
    "build": "electron-builder --win portable",
    "install-startup": "node scripts/install-startup-shortcut.js"
  },
  "devDependencies": {
    "electron": "^31.0.0",
    "electron-builder": "^24.13.3"
  },
  "dependencies": {},
  "build": {
    "appId": "com.chandan.desktopblobpet",
    "productName": "DesktopBlobPet",
    "files": [
      "src/**/*"
    ],
    "win": {
      "target": "portable"
    },
    "portable": {
      "artifactName": "DesktopBlobPet.exe"
    }
  }
}
```

- [ ] **Step 2: Create `.gitignore`**

```
node_modules/
dist/
*.log
```

- [ ] **Step 3: Create `src/renderer/index.html`**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      background: transparent;
      overflow: hidden;
      width: 100vw;
      height: 100vh;
    }
  </style>
</head>
<body>
</body>
</html>
```

- [ ] **Step 4: Create `src/main/main.js`**

```js
const path = require('path');
const { app, BrowserWindow, screen } = require('electron');

let mainWindow = null;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

module.exports = { createWindow };
```

- [ ] **Step 5: Install dependencies and run the app**

Run: `npm install`
Then: `npm start`

Expected: A fully transparent window opens (no visible border, background, or taskbar entry). Move your mouse over the screen and click on desktop icons or other app windows underneath — clicks should pass straight through, confirming click-through works. Close via `Alt+F4` or Task Manager for now (no quit UI yet).

- [ ] **Step 6: Commit**

```bash
git add package.json .gitignore src/main/main.js src/renderer/index.html
git commit -m "feat: scaffold transparent click-through overlay window"
```

---

### Task 2: Mood bucket pure logic + tests

**Files:**
- Create: `src/shared/moodBucket.js`
- Test: `tests/moodBucket.test.js`

**Interfaces:**
- Produces: `classifyApp(processName: string|null|undefined): 'coding'|'browser'|'other'`, `moodForBucket(bucket: string): 'energetic'|'neutral'|'calm'` — consumed by `src/main/activeWindowMonitor.js` in Task 8.

- [ ] **Step 1: Write the failing tests**

Create `tests/moodBucket.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyApp, moodForBucket } = require('../src/shared/moodBucket');

test('classifyApp buckets known coding apps as coding', () => {
  assert.equal(classifyApp('Code.exe'), 'coding');
  assert.equal(classifyApp('WindowsTerminal.exe'), 'coding');
});

test('classifyApp buckets known browsers as browser', () => {
  assert.equal(classifyApp('chrome.exe'), 'browser');
  assert.equal(classifyApp('msedge.exe'), 'browser');
});

test('classifyApp buckets unknown apps as other', () => {
  assert.equal(classifyApp('notepad.exe'), 'other');
});

test('classifyApp handles missing/invalid input as other', () => {
  assert.equal(classifyApp(''), 'other');
  assert.equal(classifyApp(null), 'other');
  assert.equal(classifyApp(undefined), 'other');
});

test('classifyApp is case-insensitive', () => {
  assert.equal(classifyApp('CODE.EXE'), 'coding');
});

test('moodForBucket maps buckets to moods', () => {
  assert.equal(moodForBucket('coding'), 'energetic');
  assert.equal(moodForBucket('browser'), 'neutral');
  assert.equal(moodForBucket('other'), 'calm');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/moodBucket.test.js`
Expected: FAIL — `Cannot find module '../src/shared/moodBucket'`

- [ ] **Step 3: Write the implementation**

Create `src/shared/moodBucket.js`:

```js
const CODING_APPS = [
  'Code.exe', 'Cursor.exe',
  'WindowsTerminal.exe', 'cmd.exe', 'powershell.exe', 'pwsh.exe',
  'idea64.exe', 'pycharm64.exe', 'webstorm64.exe', 'clion64.exe',
  'sublime_text.exe', 'notepad++.exe', 'vim.exe', 'nvim.exe',
];

const BROWSER_APPS = [
  'chrome.exe', 'msedge.exe', 'firefox.exe', 'brave.exe', 'opera.exe',
];

function classifyApp(processName) {
  if (!processName || typeof processName !== 'string') return 'other';
  const normalized = processName.trim().toLowerCase();
  if (CODING_APPS.some((appName) => appName.toLowerCase() === normalized)) {
    return 'coding';
  }
  if (BROWSER_APPS.some((appName) => appName.toLowerCase() === normalized)) {
    return 'browser';
  }
  return 'other';
}

function moodForBucket(bucket) {
  switch (bucket) {
    case 'coding':
      return 'energetic';
    case 'browser':
      return 'neutral';
    default:
      return 'calm';
  }
}

module.exports = { classifyApp, moodForBucket, CODING_APPS, BROWSER_APPS };
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/moodBucket.test.js`
Expected: PASS — 6 tests passing

- [ ] **Step 5: Commit**

```bash
git add src/shared/moodBucket.js tests/moodBucket.test.js
git commit -m "feat: add app-name to mood-bucket classification"
```

---

### Task 3: Behavior state machine pure logic + tests

**Files:**
- Create: `src/renderer/stateMachine.js`
- Test: `tests/stateMachine.test.js`

**Interfaces:**
- Produces: `pickNextAmbientState(rng?: () => number): 'walk'|'sit'|'idle'|'lookAround'`, `stateDuration(state: string, mood?: 'energetic'|'neutral'|'calm', rng?: () => number): number`, `pickWalkTarget(screenWidth: number, rng?: () => number): number` — consumed by `src/renderer/renderer.js` in Task 4.

- [ ] **Step 1: Write the failing tests**

Create `tests/stateMachine.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('../src/renderer/stateMachine');

test('pickNextAmbientState picks walk for low random values', () => {
  assert.equal(pickNextAmbientState(() => 0), 'walk');
  assert.equal(pickNextAmbientState(() => 0.49), 'walk');
});

test('pickNextAmbientState picks sit for mid-low random values', () => {
  assert.equal(pickNextAmbientState(() => 0.5), 'sit');
  assert.equal(pickNextAmbientState(() => 0.69), 'sit');
});

test('pickNextAmbientState picks idle for mid-high random values', () => {
  assert.equal(pickNextAmbientState(() => 0.7), 'idle');
  assert.equal(pickNextAmbientState(() => 0.84), 'idle');
});

test('pickNextAmbientState picks lookAround for high random values', () => {
  assert.equal(pickNextAmbientState(() => 0.85), 'lookAround');
  assert.equal(pickNextAmbientState(() => 0.99), 'lookAround');
});

test('stateDuration scales with mood', () => {
  assert.equal(stateDuration('walk', 'neutral', () => 0), 1500);
  assert.equal(stateDuration('walk', 'energetic', () => 0), 1050);
  assert.equal(stateDuration('walk', 'calm', () => 0), 1950);
});

test('stateDuration returns Infinity for held state', () => {
  assert.equal(stateDuration('held', 'neutral', () => 0), Infinity);
});

test('pickWalkTarget stays within screen width', () => {
  assert.equal(pickWalkTarget(1000, () => 0), 0);
  assert.equal(pickWalkTarget(1000, () => 0.5), 500);
  assert.equal(pickWalkTarget(1000, () => 0.999), 999);
});

test('pickWalkTarget handles zero/invalid width', () => {
  assert.equal(pickWalkTarget(0, () => 0.5), 0);
  assert.equal(pickWalkTarget(null, () => 0.5), 0);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/stateMachine.test.js`
Expected: FAIL — `Cannot find module '../src/renderer/stateMachine'`

- [ ] **Step 3: Write the implementation**

Create `src/renderer/stateMachine.js`:

```js
const AMBIENT_STATES = ['walk', 'sit', 'idle', 'lookAround'];

const DURATION_RANGES_MS = {
  walk: [1500, 3500],
  sit: [2000, 5000],
  idle: [1000, 2500],
  lookAround: [800, 1500],
  happy: [600, 600],
  held: [Infinity, Infinity],
};

function pickNextAmbientState(rng = Math.random) {
  const r = rng();
  if (r < 0.5) return 'walk';
  if (r < 0.7) return 'sit';
  if (r < 0.85) return 'idle';
  return 'lookAround';
}

function stateDuration(state, mood = 'neutral', rng = Math.random) {
  const range = DURATION_RANGES_MS[state] || [1000, 1000];
  const [min, max] = range;
  if (!isFinite(min)) return Infinity;
  const speedFactor = mood === 'energetic' ? 0.7 : mood === 'calm' ? 1.3 : 1;
  return Math.round((min + rng() * (max - min)) * speedFactor);
}

function pickWalkTarget(screenWidth, rng = Math.random) {
  if (!screenWidth || screenWidth <= 0) return 0;
  return Math.round(rng() * screenWidth);
}

module.exports = { AMBIENT_STATES, pickNextAmbientState, stateDuration, pickWalkTarget };
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/stateMachine.test.js`
Expected: PASS — 8 tests passing

- [ ] **Step 5: Commit**

```bash
git add src/renderer/stateMachine.js tests/stateMachine.test.js
git commit -m "feat: add ambient behavior state machine"
```

---

### Task 4: Blob visual & ambient wandering loop

**Files:**
- Create: `src/renderer/styles.css`
- Create: `src/renderer/renderer.js`
- Modify: `src/renderer/index.html` (full replace)

**Interfaces:**
- Consumes: `pickNextAmbientState`, `stateDuration`, `pickWalkTarget` from `src/renderer/stateMachine.js` (Task 3).
- Produces: a running ambient loop in `src/renderer/renderer.js` with module-level `blob`, `currentMood`, `currentLeft`, `currentBottom`, `ambientTimer` — extended by Tasks 5, 6, 8, 9.

- [ ] **Step 1: Replace `src/renderer/index.html`**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div id="blob">
    <div class="eye left"></div>
    <div class="eye right"></div>
  </div>
  <script src="renderer.js"></script>
</body>
</html>
```

- [ ] **Step 2: Create `src/renderer/styles.css`**

```css
html, body {
  margin: 0;
  padding: 0;
  background: transparent;
  overflow: hidden;
  width: 100vw;
  height: 100vh;
}

#blob {
  position: absolute;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #8ec9ff, #3b82f6 70%);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.3);
}

#blob .eye {
  position: absolute;
  width: 8px;
  height: 8px;
  background: #1e293b;
  border-radius: 50%;
  top: 22px;
}

#blob .eye.left { left: 16px; }
#blob .eye.right { left: 34px; }

#blob.state-walk { animation: squish-walk 0.6s ease-in-out infinite; }
@keyframes squish-walk {
  0%, 100% { transform: scaleX(1) scaleY(1); }
  50% { transform: scaleX(1.15) scaleY(0.85); }
}

#blob.state-idle { animation: breathe 2s ease-in-out infinite; }
@keyframes breathe {
  0%, 100% { transform: scaleY(1); }
  50% { transform: scaleY(1.05); }
}

#blob.state-sit { transform: scaleY(0.7) scaleX(1.2); }
#blob.state-lookAround { animation: look 1s ease-in-out; }
@keyframes look {
  0%, 100% { transform: rotate(0deg); }
  50% { transform: rotate(8deg); }
}

#blob.state-happy { animation: bounce 0.4s ease-in-out; }
@keyframes bounce {
  0% { transform: translateY(0) scale(1); }
  40% { transform: translateY(-20px) scale(1.1); }
  100% { transform: translateY(0) scale(1); }
}

#blob.state-held {
  transform: scale(1.1);
  box-shadow: 0 8px 16px rgba(0, 0, 0, 0.4);
}
```

- [ ] **Step 3: Create `src/renderer/renderer.js`**

```js
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('./stateMachine');

const blob = document.getElementById('blob');
const BLOB_SIZE = 60;

let currentMood = 'neutral';
let currentLeft = Math.round(Math.random() * (window.innerWidth - BLOB_SIZE));
let currentBottom = 20;
let ambientTimer = null;

function applyState(state) {
  blob.className = `state-${state}`;
}

function ambientTick() {
  const state = pickNextAmbientState(Math.random);
  applyState(state);

  if (state === 'walk') {
    const target = pickWalkTarget(window.innerWidth - BLOB_SIZE, Math.random);
    const duration = stateDuration('walk', currentMood, Math.random);
    blob.style.transition = `left ${duration}ms linear`;
    blob.style.left = `${target}px`;
    currentLeft = target;
    ambientTimer = setTimeout(ambientTick, duration);
    return;
  }

  const duration = stateDuration(state, currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
}

function init() {
  blob.style.position = 'absolute';
  blob.style.left = `${currentLeft}px`;
  blob.style.bottom = `${currentBottom}px`;
  ambientTick();
}

window.addEventListener('DOMContentLoaded', init);
```

- [ ] **Step 4: Manual verification**

Run: `npm start`
Expected: A small blue blob with two eyes appears near the bottom of the screen. Over the next 10-20 seconds it walks to different points along the bottom, pausing to sit, idle-breathe, or look around between walks. Motion looks squishy, not linear/robotic.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/index.html src/renderer/styles.css src/renderer/renderer.js
git commit -m "feat: render blob and drive ambient wandering loop"
```

---

### Task 5: Click & drag interaction

**Files:**
- Modify: `src/main/main.js` (full replace)
- Modify: `src/renderer/renderer.js` (full replace)

**Interfaces:**
- Consumes: `ambientTimer`, `applyState`, `ambientTick`, `blob`, `currentMood` module state from Task 4.
- Produces: `isDragging`, `dragOffset` module state; an IPC channel `set-ignore-mouse-events` (renderer → main) — no other task depends on this channel.

- [ ] **Step 1: Replace `src/main/main.js`**

```js
const path = require('path');
const { app, BrowserWindow, screen, ipcMain } = require('electron');

let mainWindow = null;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  if (mainWindow) {
    mainWindow.setIgnoreMouseEvents(ignore, options);
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

module.exports = { createWindow };
```

- [ ] **Step 2: Replace `src/renderer/renderer.js`**

```js
const { ipcRenderer } = require('electron');
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('./stateMachine');

const blob = document.getElementById('blob');
const BLOB_SIZE = 60;

let currentMood = 'neutral';
let currentLeft = Math.round(Math.random() * (window.innerWidth - BLOB_SIZE));
let currentBottom = 20;
let ambientTimer = null;
let isDragging = false;
let dragOffset = { x: 0, y: 0 };

function applyState(state) {
  blob.className = `state-${state}`;
}

function ambientTick() {
  const state = pickNextAmbientState(Math.random);
  applyState(state);

  if (state === 'walk') {
    const target = pickWalkTarget(window.innerWidth - BLOB_SIZE, Math.random);
    const duration = stateDuration('walk', currentMood, Math.random);
    blob.style.transition = `left ${duration}ms linear`;
    blob.style.left = `${target}px`;
    currentLeft = target;
    ambientTimer = setTimeout(ambientTick, duration);
    return;
  }

  const duration = stateDuration(state, currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
}

function isPointInBlob(x, y) {
  const rect = blob.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

window.addEventListener('mousemove', (e) => {
  if (isDragging) {
    blob.style.transition = 'none';
    currentLeft = e.clientX - dragOffset.x;
    currentBottom = window.innerHeight - e.clientY - dragOffset.y;
    blob.style.left = `${currentLeft}px`;
    blob.style.bottom = `${currentBottom}px`;
    return;
  }
  const hovering = isPointInBlob(e.clientX, e.clientY);
  ipcRenderer.send('set-ignore-mouse-events', !hovering, { forward: true });
});

blob.addEventListener('mousedown', (e) => {
  isDragging = true;
  clearTimeout(ambientTimer);
  applyState('held');
  const rect = blob.getBoundingClientRect();
  dragOffset.x = e.clientX - rect.left;
  dragOffset.y = rect.bottom - e.clientY;
  e.preventDefault();
});

window.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  applyState('happy');
  const duration = stateDuration('happy', currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
});

function init() {
  blob.style.position = 'absolute';
  blob.style.left = `${currentLeft}px`;
  blob.style.bottom = `${currentBottom}px`;
  ambientTick();
}

window.addEventListener('DOMContentLoaded', init);
```

- [ ] **Step 3: Manual verification**

Run: `npm start`
Expected: Moving the mouse near the blob (without clicking) doesn't disturb it. Clicking and holding on the blob picks it up (it visibly scales up slightly) and follows the cursor exactly; releasing drops it with a little bounce and it resumes wandering from the drop point a moment later. Clicking elsewhere on the screen still passes through to whatever is underneath.

- [ ] **Step 4: Commit**

```bash
git add src/main/main.js src/renderer/renderer.js
git commit -m "feat: add click-to-react and drag-to-move interaction"
```

---

### Task 6: Sound effects on interaction

**Files:**
- Create: `src/renderer/sound.js`
- Modify: `src/renderer/renderer.js` (full replace)

**Interfaces:**
- Produces: `setMuted(muted: boolean): void`, `isMuted(): boolean`, `playChirp(): void`, `playPop(): void` — `setMuted` is consumed by the tray mute wiring in Task 7.
- Consumes: nothing new from earlier tasks beyond what Task 5 already established.

- [ ] **Step 1: Create `src/renderer/sound.js`**

```js
let audioCtx = null;
let muted = false;

function getContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function setMuted(value) {
  muted = value;
}

function isMuted() {
  return muted;
}

function playTone(frequency, durationMs) {
  if (muted) return;
  try {
    const ctx = getContext();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + durationMs / 1000);
  } catch (err) {
    console.error('Sound playback failed:', err);
  }
}

function playChirp() {
  playTone(880, 150);
}

function playPop() {
  playTone(440, 100);
}

module.exports = { setMuted, isMuted, playChirp, playPop };
```

- [ ] **Step 2: Replace `src/renderer/renderer.js`**

```js
const { ipcRenderer } = require('electron');
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('./stateMachine');
const sound = require('./sound');

const blob = document.getElementById('blob');
const BLOB_SIZE = 60;

let currentMood = 'neutral';
let currentLeft = Math.round(Math.random() * (window.innerWidth - BLOB_SIZE));
let currentBottom = 20;
let ambientTimer = null;
let isDragging = false;
let dragOffset = { x: 0, y: 0 };

function applyState(state) {
  blob.className = `state-${state}`;
}

function ambientTick() {
  const state = pickNextAmbientState(Math.random);
  applyState(state);

  if (state === 'walk') {
    const target = pickWalkTarget(window.innerWidth - BLOB_SIZE, Math.random);
    const duration = stateDuration('walk', currentMood, Math.random);
    blob.style.transition = `left ${duration}ms linear`;
    blob.style.left = `${target}px`;
    currentLeft = target;
    ambientTimer = setTimeout(ambientTick, duration);
    return;
  }

  const duration = stateDuration(state, currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
}

function isPointInBlob(x, y) {
  const rect = blob.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

window.addEventListener('mousemove', (e) => {
  if (isDragging) {
    blob.style.transition = 'none';
    currentLeft = e.clientX - dragOffset.x;
    currentBottom = window.innerHeight - e.clientY - dragOffset.y;
    blob.style.left = `${currentLeft}px`;
    blob.style.bottom = `${currentBottom}px`;
    return;
  }
  const hovering = isPointInBlob(e.clientX, e.clientY);
  ipcRenderer.send('set-ignore-mouse-events', !hovering, { forward: true });
});

blob.addEventListener('mousedown', (e) => {
  isDragging = true;
  clearTimeout(ambientTimer);
  applyState('held');
  sound.playPop();
  const rect = blob.getBoundingClientRect();
  dragOffset.x = e.clientX - rect.left;
  dragOffset.y = rect.bottom - e.clientY;
  e.preventDefault();
});

window.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  applyState('happy');
  sound.playChirp();
  const duration = stateDuration('happy', currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
});

function init() {
  blob.style.position = 'absolute';
  blob.style.left = `${currentLeft}px`;
  blob.style.bottom = `${currentBottom}px`;
  ambientTick();
}

window.addEventListener('DOMContentLoaded', init);
```

- [ ] **Step 3: Manual verification**

Run: `npm start`
Expected: Picking up the blob plays a short low pop; releasing it plays a short higher chirp. No errors in the DevTools console (open with `Ctrl+Shift+I` while the window is focused, if needed — the window is normally not focusable, so temporarily add `mainWindow.webContents.openDevTools({ mode: 'detach' })` after `loadFile` to check, then remove it).

- [ ] **Step 4: Commit**

```bash
git add src/renderer/sound.js src/renderer/renderer.js
git commit -m "feat: add synthesized sound effects for pickup and release"
```

---

### Task 7: System tray (mute, pause, quit)

**Files:**
- Create: `src/main/tray.js`
- Modify: `src/main/main.js` (full replace)
- Modify: `src/renderer/renderer.js` (full replace)

**Interfaces:**
- Consumes: `sound.setMuted` from Task 6.
- Produces: `createTray({ initialMuted, onToggleMute, onTogglePause, onQuit })` in `src/main/tray.js`; IPC channels `mute-change` and `pause-change` (main → renderer) — `mute-change` is also used in Task 9.

- [ ] **Step 1: Create `src/main/tray.js`**

```js
const { Tray, Menu, nativeImage } = require('electron');

const ICON_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAdElEQVR4nGNgoBAw4pKQc1j/H5n/6EAgVrUsuDTKOrmjyUDE0Q1iRNeMqREVPN63E8UQJlI0w1yG7D0mBgoBEym2Y3MFE1VcMPAGPDoQyAiKHmIBclQyUcUFDCS4Aj0hYaRvXEkZZjjepIzNIGQXEnQeOQAA7lI4b7TZXjgAAAAASUVORK5CYII=';

function createTray({ initialMuted, onToggleMute, onTogglePause, onQuit }) {
  const icon = nativeImage.createFromDataURL(ICON_DATA_URL);
  const tray = new Tray(icon);
  tray.setToolTip('Desktop Blob Pet');

  let muted = initialMuted;
  let paused = false;

  function buildMenu() {
    return Menu.buildFromTemplate([
      {
        label: muted ? 'Unmute' : 'Mute',
        click: () => {
          muted = !muted;
          onToggleMute(muted);
          tray.setContextMenu(buildMenu());
        },
      },
      {
        label: paused ? 'Resume' : 'Pause',
        click: () => {
          paused = !paused;
          onTogglePause(paused);
          tray.setContextMenu(buildMenu());
        },
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => onQuit(),
      },
    ]);
  }

  tray.setContextMenu(buildMenu());
  return tray;
}

module.exports = { createTray };
```

- [ ] **Step 2: Replace `src/main/main.js`**

```js
const path = require('path');
const { app, BrowserWindow, screen, ipcMain } = require('electron');
const { createTray } = require('./tray');

let mainWindow = null;
let tray = null;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  if (mainWindow) {
    mainWindow.setIgnoreMouseEvents(ignore, options);
  }
});

app.whenReady().then(() => {
  createWindow();
  tray = createTray({
    initialMuted: false,
    onToggleMute: (muted) => {
      if (mainWindow) mainWindow.webContents.send('mute-change', muted);
    },
    onTogglePause: (paused) => {
      if (mainWindow) mainWindow.webContents.send('pause-change', paused);
    },
    onQuit: () => app.quit(),
  });
});

app.on('window-all-closed', () => {
  app.quit();
});

module.exports = { createWindow };
```

- [ ] **Step 3: Replace `src/renderer/renderer.js`**

```js
const { ipcRenderer } = require('electron');
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('./stateMachine');
const sound = require('./sound');

const blob = document.getElementById('blob');
const BLOB_SIZE = 60;

let currentMood = 'neutral';
let currentLeft = Math.round(Math.random() * (window.innerWidth - BLOB_SIZE));
let currentBottom = 20;
let ambientTimer = null;
let isDragging = false;
let isPaused = false;
let dragOffset = { x: 0, y: 0 };

function applyState(state) {
  blob.className = `state-${state}`;
}

function ambientTick() {
  const state = pickNextAmbientState(Math.random);
  applyState(state);

  if (state === 'walk') {
    const target = pickWalkTarget(window.innerWidth - BLOB_SIZE, Math.random);
    const duration = stateDuration('walk', currentMood, Math.random);
    blob.style.transition = `left ${duration}ms linear`;
    blob.style.left = `${target}px`;
    currentLeft = target;
    ambientTimer = setTimeout(ambientTick, duration);
    return;
  }

  const duration = stateDuration(state, currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
}

function isPointInBlob(x, y) {
  const rect = blob.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

window.addEventListener('mousemove', (e) => {
  if (isDragging) {
    blob.style.transition = 'none';
    currentLeft = e.clientX - dragOffset.x;
    currentBottom = window.innerHeight - e.clientY - dragOffset.y;
    blob.style.left = `${currentLeft}px`;
    blob.style.bottom = `${currentBottom}px`;
    return;
  }
  const hovering = isPointInBlob(e.clientX, e.clientY);
  ipcRenderer.send('set-ignore-mouse-events', !hovering, { forward: true });
});

blob.addEventListener('mousedown', (e) => {
  isDragging = true;
  clearTimeout(ambientTimer);
  applyState('held');
  sound.playPop();
  const rect = blob.getBoundingClientRect();
  dragOffset.x = e.clientX - rect.left;
  dragOffset.y = rect.bottom - e.clientY;
  e.preventDefault();
});

window.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  applyState('happy');
  sound.playChirp();
  const duration = stateDuration('happy', currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
});

ipcRenderer.on('mute-change', (event, muted) => {
  sound.setMuted(muted);
});

ipcRenderer.on('pause-change', (event, paused) => {
  isPaused = paused;
  if (paused) {
    clearTimeout(ambientTimer);
  } else {
    ambientTick();
  }
});

function init() {
  blob.style.position = 'absolute';
  blob.style.left = `${currentLeft}px`;
  blob.style.bottom = `${currentBottom}px`;
  ambientTick();
}

window.addEventListener('DOMContentLoaded', init);
```

- [ ] **Step 4: Manual verification**

Run: `npm start`
Expected: A tray icon (small blue circle) appears in the Windows system tray. Right-clicking shows Mute/Unmute, Pause/Resume, and Quit. Muting silences the pickup/release sounds. Pausing freezes the blob's wandering in place (it stops moving to new spots); Resume makes it continue. Quit closes the app and removes the tray icon.

- [ ] **Step 5: Commit**

```bash
git add src/main/tray.js src/main/main.js src/renderer/renderer.js
git commit -m "feat: add system tray with mute, pause, and quit"
```

---

### Task 8: Focused-app detection & mood integration

**Files:**
- Create: `src/main/activeWindowMonitor.js`
- Modify: `src/main/main.js` (full replace)
- Modify: `src/renderer/renderer.js` (full replace)

**Interfaces:**
- Consumes: `classifyApp`, `moodForBucket` from `src/shared/moodBucket.js` (Task 2).
- Produces: `startMonitoring(onMoodChange: (mood: string) => void): () => void` in `src/main/activeWindowMonitor.js`; IPC channel `mood-change` (main → renderer).

- [ ] **Step 1: Install `active-win`**

Run: `npm install active-win@^8.0.0`

- [ ] **Step 2: Create `src/main/activeWindowMonitor.js`**

```js
const activeWin = require('active-win');
const { classifyApp, moodForBucket } = require('../shared/moodBucket');

const POLL_INTERVAL_MS = 2000;

function startMonitoring(onMoodChange) {
  let lastMood = null;
  let failed = false;

  async function poll() {
    if (failed) return;
    try {
      const result = await activeWin();
      const processName = result && result.owner ? result.owner.name : null;
      const bucket = classifyApp(processName);
      const mood = moodForBucket(bucket);
      if (mood !== lastMood) {
        lastMood = mood;
        onMoodChange(mood);
      }
    } catch (err) {
      console.error('active-win polling failed, falling back to neutral mood:', err);
      failed = true;
      onMoodChange('neutral');
    }
  }

  const timer = setInterval(poll, POLL_INTERVAL_MS);
  poll();

  return () => clearInterval(timer);
}

module.exports = { startMonitoring, POLL_INTERVAL_MS };
```

- [ ] **Step 3: Replace `src/main/main.js`**

```js
const path = require('path');
const { app, BrowserWindow, screen, ipcMain } = require('electron');
const { createTray } = require('./tray');
const { startMonitoring } = require('./activeWindowMonitor');

let mainWindow = null;
let tray = null;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.webContents.once('did-finish-load', () => {
    startMonitoring((mood) => {
      if (mainWindow) {
        mainWindow.webContents.send('mood-change', mood);
      }
    });
  });
}

ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  if (mainWindow) {
    mainWindow.setIgnoreMouseEvents(ignore, options);
  }
});

app.whenReady().then(() => {
  createWindow();
  tray = createTray({
    initialMuted: false,
    onToggleMute: (muted) => {
      if (mainWindow) mainWindow.webContents.send('mute-change', muted);
    },
    onTogglePause: (paused) => {
      if (mainWindow) mainWindow.webContents.send('pause-change', paused);
    },
    onQuit: () => app.quit(),
  });
});

app.on('window-all-closed', () => {
  app.quit();
});

module.exports = { createWindow };
```

- [ ] **Step 4: Replace `src/renderer/renderer.js`**

```js
const { ipcRenderer } = require('electron');
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('./stateMachine');
const sound = require('./sound');

const blob = document.getElementById('blob');
const BLOB_SIZE = 60;

let currentMood = 'neutral';
let currentLeft = Math.round(Math.random() * (window.innerWidth - BLOB_SIZE));
let currentBottom = 20;
let ambientTimer = null;
let isDragging = false;
let isPaused = false;
let dragOffset = { x: 0, y: 0 };

function applyState(state) {
  blob.className = `state-${state}`;
}

function ambientTick() {
  const state = pickNextAmbientState(Math.random);
  applyState(state);

  if (state === 'walk') {
    const target = pickWalkTarget(window.innerWidth - BLOB_SIZE, Math.random);
    const duration = stateDuration('walk', currentMood, Math.random);
    blob.style.transition = `left ${duration}ms linear`;
    blob.style.left = `${target}px`;
    currentLeft = target;
    ambientTimer = setTimeout(ambientTick, duration);
    return;
  }

  const duration = stateDuration(state, currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
}

function isPointInBlob(x, y) {
  const rect = blob.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

window.addEventListener('mousemove', (e) => {
  if (isDragging) {
    blob.style.transition = 'none';
    currentLeft = e.clientX - dragOffset.x;
    currentBottom = window.innerHeight - e.clientY - dragOffset.y;
    blob.style.left = `${currentLeft}px`;
    blob.style.bottom = `${currentBottom}px`;
    return;
  }
  const hovering = isPointInBlob(e.clientX, e.clientY);
  ipcRenderer.send('set-ignore-mouse-events', !hovering, { forward: true });
});

blob.addEventListener('mousedown', (e) => {
  isDragging = true;
  clearTimeout(ambientTimer);
  applyState('held');
  sound.playPop();
  const rect = blob.getBoundingClientRect();
  dragOffset.x = e.clientX - rect.left;
  dragOffset.y = rect.bottom - e.clientY;
  e.preventDefault();
});

window.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  applyState('happy');
  sound.playChirp();
  const duration = stateDuration('happy', currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
});

ipcRenderer.on('mute-change', (event, muted) => {
  sound.setMuted(muted);
});

ipcRenderer.on('pause-change', (event, paused) => {
  isPaused = paused;
  if (paused) {
    clearTimeout(ambientTimer);
  } else {
    ambientTick();
  }
});

ipcRenderer.on('mood-change', (event, mood) => {
  currentMood = mood;
});

function init() {
  blob.style.position = 'absolute';
  blob.style.left = `${currentLeft}px`;
  blob.style.bottom = `${currentBottom}px`;
  ambientTick();
}

window.addEventListener('DOMContentLoaded', init);
```

- [ ] **Step 5: Manual verification**

Run: `npm start`
Focus a coding app (e.g. VS Code or a terminal) for at least 2 seconds, then watch the blob — it should start cycling through walk/sit/idle states noticeably faster. Switch focus to a browser, then to something else (e.g. File Explorer); the pace should settle back down. Confirm the app doesn't crash if you rapidly switch focus between many apps.

- [ ] **Step 6: Commit**

```bash
git add src/main/activeWindowMonitor.js src/main/main.js src/renderer/renderer.js package.json package-lock.json
git commit -m "feat: bias blob mood based on the focused application"
```

---

### Task 9: Persistence (position + mute)

**Files:**
- Create: `src/main/store.js`
- Modify: `src/main/main.js` (full replace)
- Modify: `src/renderer/renderer.js` (full replace)

**Interfaces:**
- Produces: `getPosition(): {left: number, bottom: number}`, `setPosition(position): void`, `getMuted(): boolean`, `setMuted(muted): void` in `src/main/store.js`; IPC handler `get-initial-state` (renderer invokes, main handles) and channel `save-position` (renderer → main).

- [ ] **Step 1: Install `electron-store`**

Run: `npm install electron-store@^8.0.0`

- [ ] **Step 2: Create `src/main/store.js`**

```js
const Store = require('electron-store');

let store;
const memoryFallback = {
  position: { left: 100, bottom: 20 },
  muted: false,
};

function getStore() {
  if (store === undefined) {
    try {
      store = new Store({ defaults: memoryFallback });
    } catch (err) {
      console.error('electron-store failed to initialize, using in-memory defaults:', err);
      store = null;
    }
  }
  return store;
}

function getPosition() {
  const s = getStore();
  if (!s) return memoryFallback.position;
  try {
    return s.get('position', memoryFallback.position);
  } catch (err) {
    console.error('Failed to read position, using default:', err);
    return memoryFallback.position;
  }
}

function setPosition(position) {
  const s = getStore();
  if (!s) {
    memoryFallback.position = position;
    return;
  }
  try {
    s.set('position', position);
  } catch (err) {
    console.error('Failed to persist position:', err);
  }
}

function getMuted() {
  const s = getStore();
  if (!s) return memoryFallback.muted;
  try {
    return s.get('muted', memoryFallback.muted);
  } catch (err) {
    console.error('Failed to read muted state, using default:', err);
    return memoryFallback.muted;
  }
}

function setMuted(muted) {
  const s = getStore();
  if (!s) {
    memoryFallback.muted = muted;
    return;
  }
  try {
    s.set('muted', muted);
  } catch (err) {
    console.error('Failed to persist muted state:', err);
  }
}

module.exports = { getPosition, setPosition, getMuted, setMuted };
```

- [ ] **Step 3: Replace `src/main/main.js`**

```js
const path = require('path');
const { app, BrowserWindow, screen, ipcMain } = require('electron');
const { createTray } = require('./tray');
const { startMonitoring } = require('./activeWindowMonitor');
const { getPosition, setPosition, getMuted, setMuted } = require('./store');

let mainWindow = null;
let tray = null;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.webContents.once('did-finish-load', () => {
    startMonitoring((mood) => {
      if (mainWindow) {
        mainWindow.webContents.send('mood-change', mood);
      }
    });
  });
}

ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  if (mainWindow) {
    mainWindow.setIgnoreMouseEvents(ignore, options);
  }
});

ipcMain.handle('get-initial-state', () => ({
  position: getPosition(),
  muted: getMuted(),
}));

ipcMain.on('save-position', (event, position) => {
  setPosition(position);
});

app.whenReady().then(() => {
  createWindow();
  tray = createTray({
    initialMuted: getMuted(),
    onToggleMute: (muted) => {
      setMuted(muted);
      if (mainWindow) mainWindow.webContents.send('mute-change', muted);
    },
    onTogglePause: (paused) => {
      if (mainWindow) mainWindow.webContents.send('pause-change', paused);
    },
    onQuit: () => app.quit(),
  });
});

app.on('window-all-closed', () => {
  app.quit();
});

module.exports = { createWindow };
```

- [ ] **Step 4: Replace `src/renderer/renderer.js`**

```js
const { ipcRenderer } = require('electron');
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('./stateMachine');
const sound = require('./sound');

const blob = document.getElementById('blob');
const BLOB_SIZE = 60;

let currentMood = 'neutral';
let currentLeft = 100;
let currentBottom = 20;
let ambientTimer = null;
let isDragging = false;
let isPaused = false;
let dragOffset = { x: 0, y: 0 };

function applyState(state) {
  blob.className = `state-${state}`;
}

function ambientTick() {
  const state = pickNextAmbientState(Math.random);
  applyState(state);

  if (state === 'walk') {
    const target = pickWalkTarget(window.innerWidth - BLOB_SIZE, Math.random);
    const duration = stateDuration('walk', currentMood, Math.random);
    blob.style.transition = `left ${duration}ms linear`;
    blob.style.left = `${target}px`;
    currentLeft = target;
    ambientTimer = setTimeout(ambientTick, duration);
    return;
  }

  const duration = stateDuration(state, currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
}

function isPointInBlob(x, y) {
  const rect = blob.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

window.addEventListener('mousemove', (e) => {
  if (isDragging) {
    blob.style.transition = 'none';
    currentLeft = e.clientX - dragOffset.x;
    currentBottom = window.innerHeight - e.clientY - dragOffset.y;
    blob.style.left = `${currentLeft}px`;
    blob.style.bottom = `${currentBottom}px`;
    return;
  }
  const hovering = isPointInBlob(e.clientX, e.clientY);
  ipcRenderer.send('set-ignore-mouse-events', !hovering, { forward: true });
});

blob.addEventListener('mousedown', (e) => {
  isDragging = true;
  clearTimeout(ambientTimer);
  applyState('held');
  sound.playPop();
  const rect = blob.getBoundingClientRect();
  dragOffset.x = e.clientX - rect.left;
  dragOffset.y = rect.bottom - e.clientY;
  e.preventDefault();
});

window.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  applyState('happy');
  sound.playChirp();
  ipcRenderer.send('save-position', { left: currentLeft, bottom: currentBottom });
  const duration = stateDuration('happy', currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
});

ipcRenderer.on('mute-change', (event, muted) => {
  sound.setMuted(muted);
});

ipcRenderer.on('pause-change', (event, paused) => {
  isPaused = paused;
  if (paused) {
    clearTimeout(ambientTimer);
  } else {
    ambientTick();
  }
});

ipcRenderer.on('mood-change', (event, mood) => {
  currentMood = mood;
});

async function init() {
  const initialState = await ipcRenderer.invoke('get-initial-state');
  currentLeft = initialState.position.left;
  currentBottom = initialState.position.bottom;
  sound.setMuted(initialState.muted);

  blob.style.position = 'absolute';
  blob.style.left = `${currentLeft}px`;
  blob.style.bottom = `${currentBottom}px`;
  ambientTick();
}

window.addEventListener('DOMContentLoaded', init);
```

- [ ] **Step 5: Manual verification**

Run: `npm start`. Drag the blob to a new spot near the right edge of the screen, then quit via the tray menu. Run `npm start` again — the blob should reappear near where you dropped it, not at a random position. Mute it via the tray, quit, and relaunch — it should still be muted.

- [ ] **Step 6: Commit**

```bash
git add src/main/store.js src/main/main.js src/renderer/renderer.js package.json package-lock.json
git commit -m "feat: persist blob position and mute state across restarts"
```

---

### Task 10: Packaging & Windows Startup auto-launch

**Files:**
- Create: `scripts/install-startup-shortcut.js`

**Interfaces:**
- Consumes: nothing from prior tasks (operates on the packaged output, not the source).
- Produces: nothing consumed by other tasks — this is the terminal task.

- [ ] **Step 1: Build the portable executable**

Run: `npm run build`
Expected: `dist/DesktopBlobPet.exe` is created (electron-builder logs the output path on success).

- [ ] **Step 2: Create `scripts/install-startup-shortcut.js`**

```js
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const exePath = path.resolve(__dirname, '..', 'dist', 'DesktopBlobPet.exe');
const startupDir = path.join(
  os.homedir(),
  'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup'
);
const shortcutPath = path.join(startupDir, 'DesktopBlobPet.lnk');

const psScript = [
  '$WshShell = New-Object -ComObject WScript.Shell',
  `$Shortcut = $WshShell.CreateShortcut("${shortcutPath}")`,
  `$Shortcut.TargetPath = "${exePath}"`,
  `$Shortcut.WorkingDirectory = "${path.dirname(exePath)}"`,
  '$Shortcut.Save()',
].join('\n');

execFileSync('powershell.exe', ['-NoProfile', '-Command', psScript], { stdio: 'inherit' });

console.log(`Startup shortcut created at ${shortcutPath} -> ${exePath}`);
```

- [ ] **Step 3: Run the installer script**

Run: `npm run install-startup`
Expected: Console prints `Startup shortcut created at ...`. Open `shell:startup` in File Explorer's address bar and confirm `DesktopBlobPet.lnk` is present and points at `dist\DesktopBlobPet.exe`.

- [ ] **Step 4: Manual verification — full reboot test**

Log out and back in (or reboot). Expected: the blob appears on the desktop shortly after login with no manual action, using the position/mute state from the last run.

- [ ] **Step 5: Commit**

```bash
git add scripts/install-startup-shortcut.js
git commit -m "feat: add packaging and Windows Startup auto-launch script"
```

---

## Self-Review Notes

- **Spec coverage:** overlay/click-through (Task 1), ambient wander loop (Task 3-4), focused-app mood detection with fallback (Task 8), click/drag interaction (Task 5), sound with mute (Task 6-7), tray pause/mute/quit (Task 7), persistence with fallback (Task 9), packaging + auto-start (Task 10), unit tests for the two pure logic modules (Tasks 2-3), manual test checklist items are embedded as verification steps throughout. No spec section is uncovered.
- **Placeholder scan:** no TBD/TODO markers; every step has runnable code or an exact command with expected output.
- **Type consistency:** `classifyApp`/`moodForBucket` signatures match between Task 2's implementation and Task 8's consumer. `pickNextAmbientState`/`stateDuration`/`pickWalkTarget` signatures match between Task 3's implementation and Tasks 4-9's consumers (each full-file replacement carries the same import line forward). IPC channel names (`set-ignore-mouse-events`, `mute-change`, `pause-change`, `mood-change`, `get-initial-state`, `save-position`) are consistent between each main.js/renderer.js pair across tasks.
