module.exports = (test) => {
  test('starts with the tray menu and one overlay', async (t) => {
    const labels = t.menu().items.map((i) => i.label).filter(Boolean);
    for (const label of ['Show Bubbles', 'Spawn New Bubbles', 'Theme', 'Amount', 'Sound', 'Screens',
      'Chain Reactions', 'Float Above Windows', 'Clear Bubbles', 'Launch at Login', 'Quit Desktop Bubbles']) {
      t.assert(labels.includes(label), `tray menu is missing "${label}"`);
    }
    t.equal(t.windows().length, 1, 'overlay windows');
  });

  test('defaults: Ocean, Normal amount, Normal sound, main screen, chains on', async (t) => {
    t.equal(t.checked('Theme'), ['Ocean'], 'theme');
    t.equal(t.checked('Amount'), ['Normal'], 'amount');
    t.equal(t.checked('Sound'), ['Normal'], 'sound');
    t.equal(t.checked('Screens'), ['Main Screen Only'], 'screens');
    t.equal(t.menuItem('Chain Reactions').checked, true, 'chain reactions');
    t.equal(t.menuItem('Float Above Windows').checked, false, 'float above windows');
  });

  test('the page starts spawning bubbles', async (t) => {
    const win = t.mainWindow();
    await t.page(win, 'bubbles.length = 0; 1');
    await t.sleep(2000);
    t.assert(await t.page(win, 'bubbles.length') > 0, 'no bubbles spawned in 2 seconds');
  });

  test('Show Bubbles hides and shows the overlay', async (t) => {
    t.menuItem('Show Bubbles').click();
    await t.sleep(100);
    t.equal(t.mainWindow().isVisible(), false, 'visible after hiding');
    t.menuItem('Show Bubbles').click();
    await t.sleep(100);
    t.equal(t.mainWindow().isVisible(), true, 'visible after showing');
  });

  test('Clear Bubbles empties the screen', async (t) => {
    const win = t.mainWindow();
    await t.clear(win);
    await t.place(win, 100, 100);
    await t.place(win, 200, 100);
    t.menuItem('Clear Bubbles').click();
    await t.sleep(100);
    t.equal(await t.page(win, 'bubbles.length'), 0, 'items left');
  });
};
