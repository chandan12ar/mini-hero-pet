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
