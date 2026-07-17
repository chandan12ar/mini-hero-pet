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
