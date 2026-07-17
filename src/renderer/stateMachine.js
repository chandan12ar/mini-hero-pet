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
