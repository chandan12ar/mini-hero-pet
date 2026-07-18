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
