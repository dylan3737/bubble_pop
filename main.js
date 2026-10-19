const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');

let win;

function createGameWidget() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.bounds;

  win = new BrowserWindow({
    width: width,
    height: height,
    x: 0,
    y: 0,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  win.loadFile('index.html');

  // OS Specific Setup
  if (process.platform === 'darwin') {
    win.setType('desktop');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } else if (process.platform === 'win32') {
    win.setAlwaysOnBottom(true);
  }

  // Pass-through initial state: ignore clicks unless over the sprite
  win.setIgnoreMouseEvents(true, { forward: true });
}

// Handle dynamic click interaction from renderer
ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (window) {
    window.setIgnoreMouseEvents(ignore, options);
  }
});

app.whenReady().then(createGameWidget);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
