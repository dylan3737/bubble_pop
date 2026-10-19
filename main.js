const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let win;
let tray; // Keep a reference so the tray icon isn't garbage collected
let spawning = true;

// Theme ids must match the THEMES table in index.html
const THEMES = [
  { id: 'ocean', label: 'Ocean' },
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'forest', label: 'Forest' },
  { id: 'candy', label: 'Candy' },
  { id: 'soap', label: 'Soap' },
  { type: 'separator' },
  { id: 'popcorn', label: 'Popcorn' },
  { id: 'balloons', label: 'Balloons' },
  { id: 'fireworks', label: 'Fireworks' },
  { id: 'raindrops', label: 'Raindrops' },
  { id: 'snow', label: 'Snow' },
  { id: 'leaves', label: 'Leaves' },
  { type: 'separator' },
  { id: 'seasonal', label: 'Seasonal (changes with the month)' }
];

const SOUND_LEVELS = [
  { value: 0, label: 'Off' },
  { value: 0.35, label: 'Quiet' },
  { value: 1, label: 'Normal' }
];

// Amount ids must match AMOUNTS in index.html
const AMOUNTS = [
  { value: 'few', label: 'Few' },
  { value: 'normal', label: 'Normal' },
  { value: 'lots', label: 'Lots' }
];

// Saved settings live in the app's user data folder so they survive restarts
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { theme: 'ocean', aboveWindows: false, volume: 1, amount: 'normal' };

function loadSettings() {
  try {
    settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsPath(), 'utf8')) };
  } catch {
    // No saved settings yet
  }
}

function saveSettings() {
  try {
    fs.writeFileSync(settingsPath(), JSON.stringify(settings));
  } catch (err) {
    console.error('Could not save settings:', err);
  }
}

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
    // Pin the overlay in place: a missed click must not drag or zoom it
    movable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    // macOS: when another app is active, deliver the first click to the page so it pops
    // the bubble, instead of spending it on bringing this window forward
    acceptFirstMouse: true,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  win.loadFile('index.html');

  // Keep the overlay covering the whole screen: snap back if anything moves it,
  // and refit when the display's resolution or arrangement changes
  win.on('move', fitToScreen);
  screen.on('display-metrics-changed', fitToScreen);
  screen.on('display-added', fitToScreen);
  screen.on('display-removed', fitToScreen);

  if (process.platform === 'darwin') {
    // Follow the user across Spaces
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }
  applyWindowLayer();

  // Pass-through initial state: ignore clicks unless over the sprite
  win.setIgnoreMouseEvents(true, { forward: true });

  // Rebuild the menu when visibility changes so the checkbox stays in sync
  win.on('show', updateTrayMenu);
  win.on('hide', updateTrayMenu);
}

function fitToScreen() {
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds;
  const bounds = win.getBounds();
  if (bounds.x !== x || bounds.y !== y || bounds.width !== width || bounds.height !== height) {
    win.setBounds({ x, y, width, height });
  }
}

function applyWindowLayer() {
  if (settings.aboveWindows) {
    win.setAlwaysOnTop(true, 'floating');
  } else if (process.platform === 'darwin') {
    // Sit one level below normal app windows, so items stay on the desktop
    // behind everything but above the desktop icons, where they can still be clicked.
    // (The 'desktop' window type goes below the wallpaper and can't receive clicks.)
    win.setAlwaysOnTop(true, 'normal', -1);
  } else {
    win.setAlwaysOnTop(false);
  }
}

// Send the current settings to the page; it applies only what changed
function sendSettings() {
  win.webContents.send('settings', { ...settings, spawning });
}

// A submenu of checkmarked choices for one setting, with separators passed through
function choiceSubmenu(key, choices) {
  return choices.map((choice) => choice.type ? choice : {
    label: choice.label,
    type: 'checkbox',
    checked: settings[key] === choice.value,
    click: () => {
      settings[key] = choice.value;
      saveSettings();
      sendSettings();
      // Rebuild so only the chosen item shows a checkmark
      updateTrayMenu();
    }
  });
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
        sendSettings();
      }
    },
    {
      label: 'Theme',
      submenu: choiceSubmenu('theme', THEMES.map((t) => t.type ? t : { value: t.id, label: t.label }))
    },
    { label: 'Amount', submenu: choiceSubmenu('amount', AMOUNTS) },
    { label: 'Sound', submenu: choiceSubmenu('volume', SOUND_LEVELS) },
    {
      label: 'Float Above Windows',
      type: 'checkbox',
      checked: settings.aboveWindows,
      click: (item) => {
        settings.aboveWindows = item.checked;
        saveSettings();
        applyWindowLayer();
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

// While clicks pass through, macOS only forwards mouse moves to the page while this app
// is active, so after a missed click (which activates another app) the page would stop
// seeing the cursor and never catch clicks again. Poll the cursor here instead: it works
// regardless of which app is focused.
function trackCursor() {
  let last = null;
  setInterval(() => {
    if (!win || win.isDestroyed() || !win.isVisible()) return;
    const point = screen.getCursorScreenPoint();
    if (last && last.x === point.x && last.y === point.y) return;
    last = point;
    const bounds = win.getBounds();
    win.webContents.send('cursor', point.x - bounds.x, point.y - bounds.y);
  }, 16);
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

  loadSettings();
  createGameWidget();
  createTray();
  trackCursor();

  // Apply settings on first load and again after a reload resets the renderer
  win.webContents.on('did-finish-load', sendSettings);
}).catch((err) => {
  // A packaged app has no console, so surface startup failures instead of failing silently
  dialog.showErrorBox('Desktop Bubbles failed to start', err.stack || String(err));
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
