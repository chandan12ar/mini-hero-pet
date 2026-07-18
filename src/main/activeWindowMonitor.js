const path = require('path');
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
      const exePath = result && result.owner ? result.owner.path : null;
      const processName = exePath ? path.basename(exePath) : null;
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
