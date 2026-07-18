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
