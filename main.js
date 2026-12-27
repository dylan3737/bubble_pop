const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const overlays = new Map(); // display id -> overlay window covering that display
let tray; // Keep a reference so the tray icon isn't garbage collected
let spawning = true;
let visible = true;

// Theme ids must match the THEMES table in index.html
const THEMES = [
  { id: 'ocean', label: 'Ocean' },
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'candy', label: 'Candy' },
  { id: 'soap', label: 'Soap' },
  { type: 'separator' },
  { id: 'popcorn', label: 'Popcorn' },
  { id: 'balloons', label: 'Balloons' },
  { id: 'fireworks', label: 'Fireworks' },
  { id: 'raindrops', label: 'Raindrops' },
  { id: 'snow', label: 'Snow' },
  { id: 'forest', label: 'Forest' },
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

const SCREENS = [
  { value: 'main', label: 'Main Screen Only' },
  { value: 'all', label: 'All Screens' }
];

// Saved settings live in the app's user data folder so they survive restarts
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');
let settings = {
  theme: 'ocean', aboveWindows: false, volume: 1, amount: 'normal', screens: 'main',
  chains: true, popCount: 0
};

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

// Pops arrive quickly (chain reactions especially), so batch the save and the menu
// rebuild instead of doing both on every pop
let popSaveTimer = null;
function countPop() {
  settings.popCount++;
  updatePopCountDisplay();
  if (!popSaveTimer) {
    popSaveTimer = setTimeout(() => {
      popSaveTimer = null;
      saveSettings();
      updateTrayMenu();
    }, 1000);
  }
}

const popCountLabel = () => `${settings.popCount.toLocaleString()} popped`;

function updatePopCountDisplay() {
  if (tray) tray.setToolTip(`Desktop Bubbles: ${popCountLabel()}`);
}

// Create, refit or close overlays so there is exactly one per chosen display.
// Runs at startup, when the Screens setting changes and when displays change.
function syncOverlays() {
  const wanted = settings.screens === 'all' ? screen.getAllDisplays() : [screen.getPrimaryDisplay()];
  const wantedIds = new Set(wanted.map((d) => d.id));

  // Create before closing, so there is never a moment with no windows (which quits on Windows/Linux)
  for (const display of wanted) {
    const win = overlays.get(display.id);
    if (win) {
      fitToDisplay(win, display);
    } else {
      overlays.set(display.id, createOverlay(display));
    }
  }
  for (const [id, win] of overlays) {
    if (!wantedIds.has(id)) {
      overlays.delete(id);
      win.destroy();
    }
  }
}

// The area an overlay covers. macOS uses the whole display; elsewhere, stop at the taskbar
// so items don't fall behind it.
function overlayArea(display) {
  return process.platform === 'darwin' ? display.bounds : display.workArea;
}

function createOverlay(display) {
  const { x, y, width, height } = overlayArea(display);

  const win = new BrowserWindow({
    x, y, width, height,
    show: visible,
    // Windows: a toolbar window stays out of Alt+Tab and the taskbar
    ...(process.platform === 'win32' && { type: 'toolbar' }),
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
  // Apply settings on first load and again after a reload resets the page
  win.webContents.on('did-finish-load', () => sendSettings(win));

  // Snap back if anything moves the overlay off its display
  win.on('move', () => {
    const current = screen.getAllDisplays().find((d) => d.id === display.id);
    if (current) fitToDisplay(win, current);
  });

  if (process.platform === 'darwin') {
    // Follow the user across Spaces
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }
  applyWindowLayer(win);

  // Pass-through initial state: ignore clicks unless over the sprite
  win.setIgnoreMouseEvents(true, { forward: true });
  return win;
}

function fitToDisplay(win, display) {
  const { x, y, width, height } = overlayArea(display);
  const bounds = win.getBounds();
  if (bounds.x !== x || bounds.y !== y || bounds.width !== width || bounds.height !== height) {
    win.setBounds({ x, y, width, height });
  }
}

function applyWindowLayer(win) {
  if (settings.aboveWindows) {
    // On Windows, Electron moves 'floating' windows to just behind the taskbar each time
    // they're activated, which lets other windows cover them. 'screen-saver' is plain
    // always-on-top there. On macOS 'screen-saver' would even cover menus, so keep 'floating'.
    win.setAlwaysOnTop(true, process.platform === 'win32' ? 'screen-saver' : 'floating');
  } else if (process.platform === 'darwin') {
    // Sit one level below normal app windows, so items stay on the desktop
    // behind everything but above the desktop icons, where they can still be clicked.
    // (The 'desktop' window type goes below the wallpaper and can't receive clicks.)
    win.setAlwaysOnTop(true, 'normal', -1);
  } else {
    win.setAlwaysOnTop(false);
  }
}

// Send something to the page in every overlay
function broadcast(channel, ...args) {
  for (const win of overlays.values()) win.webContents.send(channel, ...args);
}

// Send the current settings to the page; it applies only what changed
function sendSettings(win) {
  const payload = { ...settings, spawning };
  if (win) {
    win.webContents.send('settings', payload);
  } else {
    broadcast('settings', payload);
  }
}

function setVisible(value) {
  visible = value;
  for (const win of overlays.values()) {
    if (visible) {
      win.showInactive();
    } else {
      win.hide();
    }
  }
}

// A submenu of checkmarked choices for one setting, with separators passed through
function choiceSubmenu(key, choices, onChange) {
  return choices.map((choice) => choice.type ? choice : {
    label: choice.label,
    type: 'checkbox',
    checked: settings[key] === choice.value,
    click: () => {
      settings[key] = choice.value;
      saveSettings();
      sendSettings();
      if (onChange) onChange();
      // Rebuild so only the chosen item shows a checkmark
      updateTrayMenu();
    }
  });
}

function createTray() {
  // On macOS, "Template" in the filename lets the system recolor the icon for light/dark
  // menu bars. Other platforms get the colored icon, which shows on any taskbar color.
  const iconFile = process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png';
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', iconFile));
  tray = new Tray(icon);
  updatePopCountDisplay();
  // Windows only opens a tray menu on right-click by default; open it on left-click too
  if (process.platform === 'win32') tray.on('click', () => tray.popUpContextMenu());
  updateTrayMenu();
}

function updateTrayMenu() {
  if (!tray) return;

  const menu = Menu.buildFromTemplate([
    { label: popCountLabel(), enabled: false },
    { type: 'separator' },
    {
      label: 'Show Bubbles',
      type: 'checkbox',
      checked: visible,
      click: (item) => setVisible(item.checked)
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
    { label: 'Screens', submenu: choiceSubmenu('screens', SCREENS, syncOverlays) },
    {
      label: 'Chain Reactions',
      type: 'checkbox',
      checked: settings.chains,
      click: (item) => {
        settings.chains = item.checked;
        saveSettings();
        sendSettings();
      }
    },
    {
      label: 'Float Above Windows',
      type: 'checkbox',
      checked: settings.aboveWindows,
      click: (item) => {
        settings.aboveWindows = item.checked;
        saveSettings();
        for (const win of overlays.values()) applyWindowLayer(win);
      }
    },
    { label: 'Clear Bubbles', click: () => broadcast('clear-bubbles') },
    { type: 'separator' },
    {
      label: 'Launch at Login',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked })
    },
    { label: 'Reload', click: () => overlays.forEach((win) => win.reload()) },
    { type: 'separator' },
    { label: 'Quit Desktop Bubbles', click: () => app.quit() }
  ]);

  tray.setContextMenu(menu);
}

// While clicks pass through, macOS only forwards mouse moves to the page while this app
// is active, so after a missed click (which activates another app) the page would stop
// seeing the cursor and never catch clicks again. Poll the cursor here instead: it works
// regardless of which app is focused. Each overlay gets the position relative to itself;
// on the overlays the cursor isn't over, it lands off-canvas and matches nothing.
function trackCursor() {
  let last = null;
  setInterval(() => {
    if (!visible) return;
    const point = screen.getCursorScreenPoint();
    if (last && last.x === point.x && last.y === point.y) return;
    last = point;
    for (const win of overlays.values()) {
      const bounds = win.getBounds();
      win.webContents.send('cursor', point.x - bounds.x, point.y - bounds.y);
    }
  }, 16);
}

ipcMain.on('popped', countPop);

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
  syncOverlays();
  createTray();
  trackCursor();

  // Follow resolution changes and screens being plugged in or unplugged
  screen.on('display-metrics-changed', syncOverlays);
  screen.on('display-added', syncOverlays);
  screen.on('display-removed', syncOverlays);
}).catch((err) => {
  // A packaged app has no console, so surface startup failures instead of failing silently
  dialog.showErrorBox('Desktop Bubbles failed to start', err.stack || String(err));
  app.quit();
});

// Save a pop count that's still waiting in the batch
app.on('before-quit', () => {
  if (popSaveTimer) saveSettings();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
