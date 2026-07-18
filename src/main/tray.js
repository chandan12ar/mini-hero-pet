const { Tray, Menu, nativeImage } = require('electron');

const ICON_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAdElEQVR4nGNgoBAw4pKQc1j/H5n/6EAgVrUsuDTKOrmjyUDE0Q1iRNeMqREVPN63E8UQJlI0w1yG7D0mBgoBEym2Y3MFE1VcMPAGPDoQyAiKHmIBclQyUcUFDCS4Aj0hYaRvXEkZZjjepIzNIGQXEnQeOQAA7lI4b7TZXjgAAAAASUVORK5CYII=';

function createTray({ initialMuted, onToggleMute, onTogglePause, onQuit }) {
  const icon = nativeImage.createFromDataURL(ICON_DATA_URL);
  const tray = new Tray(icon);
  tray.setToolTip('Desktop Blob Pet');

  let muted = initialMuted;
  let paused = false;

  function buildMenu() {
    return Menu.buildFromTemplate([
      {
        label: muted ? 'Unmute' : 'Mute',
        click: () => {
          muted = !muted;
          onToggleMute(muted);
          tray.setContextMenu(buildMenu());
        },
      },
      {
        label: paused ? 'Resume' : 'Pause',
        click: () => {
          paused = !paused;
          onTogglePause(paused);
          tray.setContextMenu(buildMenu());
        },
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => onQuit(),
      },
    ]);
  }

  tray.setContextMenu(buildMenu());
  return tray;
}

module.exports = { createTray };
