const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, dialog } = require('electron');
const path = require('path');

let win;
let tray; // Keep a reference so the tray icon isn't garbage collected
let spawning = true;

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

  // Follow the user across Spaces on macOS
  if (process.platform === 'darwin') {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  // Pass-through initial state: ignore clicks unless over the sprite
  win.setIgnoreMouseEvents(true, { forward: true });

  // Rebuild the menu when visibility changes so the checkbox stays in sync
  win.on('show', updateTrayMenu);
  win.on('hide', updateTrayMenu);
}

function createTray() {
  // "Template" in the filename lets macOS recolor the icon for light/dark menu bars
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'trayTemplate.png'));
  tray = new Tray(icon);
  tray.setToolTip('Desktop Bubbles');
  updateTrayMenu();
}

function updateTrayMenu() {
  if (!tray) return;

  const menu = Menu.buildFromTemplate([
    {
      label: 'Show Bubbles',
      type: 'checkbox',
      checked: win.isVisible(),
      click: (item) => (item.checked ? win.showInactive() : win.hide())
    },
    {
      label: 'Spawn New Bubbles',
      type: 'checkbox',
      checked: spawning,
      click: (item) => {
        spawning = item.checked;
        win.webContents.send('set-spawning', spawning);
      }
    },
    { label: 'Clear Bubbles', click: () => win.webContents.send('clear-bubbles') },
    { type: 'separator' },
    {
      label: 'Launch at Login',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked })
    },
    { label: 'Reload', click: () => win.reload() },
    { type: 'separator' },
    { label: 'Quit Desktop Bubbles', click: () => app.quit() }
  ]);

  tray.setContextMenu(menu);
}

// Handle dynamic click interaction from renderer
ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (window) {
    window.setIgnoreMouseEvents(ignore, options);
  }
});

app.whenReady().then(() => {
  // Run as a menu bar app on macOS (no Dock icon)
  if (process.platform === 'darwin') app.dock.hide();

  createGameWidget();
  createTray();

  // Re-apply the spawn setting after a reload resets the renderer
  win.webContents.on('did-finish-load', () => {
    win.webContents.send('set-spawning', spawning);
  });
}).catch((err) => {
  // A packaged app has no console, so surface startup failures instead of failing silently
  dialog.showErrorBox('Desktop Bubbles failed to start', err.stack || String(err));
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
