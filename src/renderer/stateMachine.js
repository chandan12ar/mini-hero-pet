const AMBIENT_STATES = ['walk', 'sit', 'idle', 'lookAround', 'fly'];

const DURATION_RANGES_MS = {
  walk: [3000, 6000],
  sit: [6000, 14000],
  idle: [4000, 9000],
  lookAround: [1200, 2000],
  fly: [3000, 5000],
  happy: [600, 600],
  held: [Infinity, Infinity],
};

function pickNextAmbientState(rng = Math.random) {
  const r = rng();
  if (r < 0.25) return 'walk';
  if (r < 0.55) return 'sit';
  if (r < 0.82) return 'idle';
  if (r < 0.96) return 'lookAround';
  return 'fly';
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
