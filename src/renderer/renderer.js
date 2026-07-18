const { ipcRenderer } = require('electron');
const { pickNextAmbientState, stateDuration, pickWalkTarget } = require('./stateMachine');
const sound = require('./sound');

const pet = document.getElementById('pet');
const PET_WIDTH = 44;
const GROUND_BOTTOM = 20;

let currentMood = 'neutral';
let currentLeft = 100;
let currentBottom = GROUND_BOTTOM;
let ambientTimer = null;
let isDragging = false;
let isPaused = false;
let dragOffset = { x: 0, y: 0 };

function applyState(state) {
  pet.className = `state-${state}`;
}

function flyTo(target) {
  applyState('fly');
  sound.playWhoosh();
  const hoverHeight = GROUND_BOTTOM + 60 + Math.round(Math.random() * 90);

  pet.style.transition = 'bottom 900ms ease-out';
  pet.style.bottom = `${hoverHeight}px`;
  currentBottom = hoverHeight;

  ambientTimer = setTimeout(() => {
    const glideMs = stateDuration('fly', currentMood, Math.random);
    pet.style.transition = `left ${glideMs}ms ease-in-out`;
    pet.style.left = `${target}px`;
    currentLeft = target;

    ambientTimer = setTimeout(() => {
      pet.style.transition = 'bottom 900ms ease-in';
      pet.style.bottom = `${GROUND_BOTTOM}px`;
      currentBottom = GROUND_BOTTOM;

      ambientTimer = setTimeout(() => {
        ambientTimer = setTimeout(ambientTick, 200);
      }, 950);
    }, glideMs + 50);
  }, 950);
}

function ambientTick() {
  const state = pickNextAmbientState(Math.random);

  if (state === 'fly') {
    flyTo(pickWalkTarget(window.innerWidth - PET_WIDTH, Math.random));
    return;
  }

  applyState(state);

  if (state === 'walk') {
    const target = pickWalkTarget(window.innerWidth - PET_WIDTH, Math.random);
    const duration = stateDuration('walk', currentMood, Math.random);
    pet.style.transition = `left ${duration}ms linear`;
    pet.style.left = `${target}px`;
    currentLeft = target;
    ambientTimer = setTimeout(ambientTick, duration);
    return;
  }

  const duration = stateDuration(state, currentMood, Math.random);
  ambientTimer = setTimeout(ambientTick, duration);
}

function isPointInPet(x, y) {
  const rect = pet.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

window.addEventListener('mousemove', (e) => {
  if (isDragging) {
    pet.style.transition = 'none';
    currentLeft = e.clientX - dragOffset.x;
    currentBottom = window.innerHeight - e.clientY - dragOffset.y;
    pet.style.left = `${currentLeft}px`;
    pet.style.bottom = `${currentBottom}px`;
    return;
  }
  const hovering = isPointInPet(e.clientX, e.clientY);
  ipcRenderer.send('set-ignore-mouse-events', !hovering, { forward: true });
});

pet.addEventListener('mousedown', (e) => {
  isDragging = true;
  clearTimeout(ambientTimer);
  applyState('held');
  sound.playPop();
  const rect = pet.getBoundingClientRect();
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
  if (!isPaused) {
    const duration = stateDuration('happy', currentMood, Math.random);
    ambientTimer = setTimeout(ambientTick, duration);
  }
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

  pet.style.left = `${currentLeft}px`;
  pet.style.bottom = `${currentBottom}px`;
  ambientTick();
}

window.addEventListener('DOMContentLoaded', init);
