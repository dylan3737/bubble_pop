const display = (id, x, width, height, taskbar = 40) => ({
  id,
  bounds: { x, y: 0, width, height },
  workArea: { x, y: 0, width, height: height - taskbar }
});

// The area an overlay should cover: the whole display on macOS, above the taskbar elsewhere
const area = (d) => (process.platform === 'darwin' ? d.bounds : d.workArea);
const sameBounds = (win, rect) => {
  const b = win.getBounds();
  return b.x === rect.x && b.y === rect.y && b.width === rect.width && b.height === rect.height;
};

module.exports = (test) => {
  test('Float Above Windows switches always-on-top', async (t) => {
    const win = t.mainWindow();
    t.menuItem('Float Above Windows').click();
    await t.sleep(100);
    t.equal(win.isAlwaysOnTop(), true, 'on top when turned on');
    t.equal(t.savedSettings().aboveWindows, true, 'saved');
    t.menuItem('Float Above Windows').click();
    await t.sleep(100);
    // macOS keeps a below-normal level when off, which Electron also reports as on top
    if (process.platform !== 'darwin') t.equal(win.isAlwaysOnTop(), false, 'on top when turned off');
  });

  test('two screens: one overlay each, sized to its screen', async (t) => {
    const { screen } = require('electron');
    t.fake.displays = [display(1, 0, 1280, 800), display(2, 1280, 1024, 768)];
    screen.emit('display-added', {}, t.fake.displays[1]);
    await t.choose('Screens', 'All Screens');
    await t.sleep(800);
    const wins = t.windows();
    t.equal(wins.length, 2, 'overlays');
    for (const d of t.fake.displays) {
      t.assert(wins.some((w) => sameBounds(w, area(d))), `no overlay covering display ${d.id}`);
    }
  });

  test('only the overlay under the cursor takes clicks', async (t) => {
    const second = t.windows().find((w) => w.getBounds().x === 1280);
    const first = t.windows().find((w) => w.getBounds().x === 0);
    for (const win of [first, second]) await t.clear(win);
    await t.place(second, 200, 300, { radius: 30 });
    await t.hover(second, 200, 300);
    t.equal(await t.page(second, 'catchingClicks'), true, 'second screen catching');
    t.equal(await t.page(first, 'catchingClicks'), false, 'first screen catching');
  });

  test('settings reach every overlay', async (t) => {
    await t.choose('Theme', 'Snow');
    for (const win of t.windows()) t.equal(await t.page(win, 'theme'), 'snow', 'theme in each overlay');
  });

  test('unplugging and replugging a screen removes and recreates its overlay', async (t) => {
    const { screen } = require('electron');
    const second = t.fake.displays.pop();
    screen.emit('display-removed', {}, second);
    await t.sleep(300);
    t.equal(t.windows().length, 1, 'overlays after unplugging');
    t.fake.displays.push(second);
    screen.emit('display-added', {}, second);
    await t.sleep(800);
    t.equal(t.windows().length, 2, 'overlays after replugging');
  });

  test('back to Main Screen Only closes the other overlay', async (t) => {
    await t.choose('Screens', 'Main Screen Only');
    await t.sleep(300);
    t.equal(t.windows().length, 1, 'overlays');
  });

  test('a moved overlay snaps back', async (t) => {
    const win = t.mainWindow();
    win.setPosition(200, 150);
    await t.sleep(300);
    t.assert(sameBounds(win, area(t.fake.displays[0])), `overlay at ${JSON.stringify(win.getBounds())}`);
  });
};
