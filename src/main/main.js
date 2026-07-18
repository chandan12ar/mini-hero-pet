const path = require('path');
const { app, BrowserWindow, screen, ipcMain } = require('electron');
const { createTray } = require('./tray');
const { startMonitoring } = require('./activeWindowMonitor');
const { getPosition, setPosition, getMuted, setMuted } = require('./store');

let mainWindow = null;
let tray = null;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.webContents.once('did-finish-load', () => {
    startMonitoring((mood) => {
      if (mainWindow) {
        mainWindow.webContents.send('mood-change', mood);
      }
    });
  });
}

ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  if (mainWindow) {
    mainWindow.setIgnoreMouseEvents(ignore, options);
  }
});

ipcMain.handle('get-initial-state', () => ({
  position: getPosition(),
  muted: getMuted(),
}));

ipcMain.on('save-position', (event, position) => {
  setPosition(position);
});

app.whenReady().then(() => {
  createWindow();
  tray = createTray({
    initialMuted: getMuted(),
    onToggleMute: (muted) => {
      setMuted(muted);
      if (mainWindow) mainWindow.webContents.send('mute-change', muted);
    },
    onTogglePause: (paused) => {
      if (mainWindow) mainWindow.webContents.send('pause-change', paused);
    },
    onQuit: () => app.quit(),
  });
});

app.on('window-all-closed', () => {
  app.quit();
});

module.exports = { createWindow };
