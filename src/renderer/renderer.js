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
