// Loaded into Electron's main process before main.js (electron --require test/harness.js .).
// It isolates settings, records the tray menu and tooltip, lets tests fake the cursor and
// the list of displays, then runs the test file named in BUBBLE_TEST and exits with its result.
const { app, BrowserWindow, Tray, screen } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

// A fresh settings folder per run, so tests never see each other's (or your) settings
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'bubbles-test-')));

let trayMenu = null;
let trayTooltip = null;
const setContextMenu = Tray.prototype.setContextMenu;
Tray.prototype.setContextMenu = function (menu) {
  trayMenu = menu;
  return setContextMenu.call(this, menu);
};
const setToolTip = Tray.prototype.setToolTip;
Tray.prototype.setToolTip = function (text) {
  trayTooltip = text;
  return setToolTip.call(this, text);
};

// The cursor starts far off screen so the real pointer never lands on test items
const fake = { cursor: { x: -10000, y: -10000 }, displays: null };

// Only synthetic mouse events from tests reach the page; the real pointer is ignored
app.on('browser-window-created', (event, win) => {
  win.webContents.on('dom-ready', () => {
    win.webContents.executeJavaScript(
      "['mousemove', 'mousedown'].forEach((type) => window.addEventListener(type, (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true)); 1"
    );
  });
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class AssertionError extends Error {}

function makeContext() {
  const t = {
    fake,
    sleep,
    windows: () => BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed()),
    // The overlay covering screen coordinate (0, 0), i.e. the main screen's
    mainWindow: () => t.windows().find((w) => w.getBounds().x === 0) || t.windows()[0],
    page: (win, code) => win.webContents.executeJavaScript(code),
    menu: () => trayMenu,
    tooltip: () => trayTooltip,
    menuItem: (label) => {
      const item = trayMenu.items.find((i) => i.label === label);
      if (!item) throw new AssertionError(`No tray menu item "${label}"`);
      return item;
    },
    // Click an item in one of the tray's submenus, e.g. choose('Theme', 'Snow')
    choose: async (submenu, label) => {
      const item = t.menuItem(submenu).submenu.items.find((i) => i.label === label);
      if (!item) throw new AssertionError(`No "${label}" in the ${submenu} menu`);
      item.click();
      await sleep(100);
    },
    checked: (submenu) => t.menuItem(submenu).submenu.items.filter((i) => i.checked).map((i) => i.label),
    savedSettings: () => JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'settings.json'), 'utf8')),
    // Stop spawning and remove everything, so a test starts from an empty screen
    clear: (win) => t.page(win, 'spawning = false; bubbles.length = 0; particles.length = 0; 1'),
    // Add one motionless item of the current theme at (x, y) in the window
    place: (win, x, y, extra = {}) => t.page(win, `(() => {
      const b = new Bubble();
      Object.assign(b, { x: ${x}, y: ${y}, speedX: 0, speedY: 0, fallSpeed: 0, wobbleAmp: 0, spin: 0, flipSpeed: 0 }, ${JSON.stringify(extra)});
      bubbles.push(b);
      return bubbles.length;
    })()`),
    // Move the (fake) cursor over a point in a window, through the same polling the app uses
    hover: async (win, x, y) => {
      const bounds = win.getBounds();
      fake.cursor = { x: bounds.x + x, y: bounds.y + y };
      await sleep(120);
    },
    // Hover, then press the mouse button there, as a real click would
    click: async (win, x, y) => {
      await t.hover(win, x, y);
      await t.page(win, `window.dispatchEvent(new MouseEvent('mousedown', { clientX: ${x}, clientY: ${y}, button: 0 })); 1`);
      await sleep(50);
    },
    assert: (condition, message) => {
      if (!condition) throw new AssertionError(message);
    },
    equal: (actual, expected, message) => {
      const a = JSON.stringify(actual);
      const e = JSON.stringify(expected);
      if (a !== e) throw new AssertionError(`${message}: expected ${e}, got ${a}`);
    }
  };
  return t;
}

async function waitForApp() {
  for (let i = 0; i < 100; i++) {
    const win = BrowserWindow.getAllWindows()[0];
    if (trayMenu && win && !win.webContents.isLoading()) return;
    await sleep(100);
  }
  throw new Error('The app did not start within 10 seconds');
}

app.whenReady().then(async () => {
  // Swap in the fakes. main.js reads these through `screen`, so it sees them too.
  const real = {
    getCursorScreenPoint: screen.getCursorScreenPoint.bind(screen),
    getAllDisplays: screen.getAllDisplays.bind(screen),
    getPrimaryDisplay: screen.getPrimaryDisplay.bind(screen)
  };
  screen.getCursorScreenPoint = () => fake.cursor || real.getCursorScreenPoint();
  screen.getAllDisplays = () => fake.displays || real.getAllDisplays();
  screen.getPrimaryDisplay = () => (fake.displays ? fake.displays[0] : real.getPrimaryDisplay());

  const tests = [];
  const define = (name, fn) => tests.push({ name, fn });
  let failed = 0;
  try {
    await waitForApp();
    await sleep(300); // Let the page receive its settings
    require(path.resolve(process.env.BUBBLE_TEST))(define);
    const t = makeContext();
    for (const { name, fn } of tests) {
      try {
        await fn(t);
        console.log(`  ok      ${name}`);
      } catch (err) {
        failed++;
        console.log(`  FAILED  ${name}\n          ${err instanceof AssertionError ? err.message : err.stack}`);
      }
    }
  } catch (err) {
    failed++;
    console.log(`  FAILED  (setup)\n          ${err.stack}`);
  }
  app.exit(failed ? 1 : 0);
});
