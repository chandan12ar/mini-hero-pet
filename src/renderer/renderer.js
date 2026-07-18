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
