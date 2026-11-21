module.exports = (test) => {
  test('starts at 0 popped', async (t) => {
    t.equal(t.menu().items[0].label, '0 popped', 'menu line');
    t.equal(t.tooltip(), 'Desktop Bubbles: 0 popped', 'tooltip');
  });

  test('counts each pop, including popcorn kernels and chained pops', async (t) => {
    const win = t.mainWindow();
    await t.page(win, 'Math.random = () => 0; 1'); // Every chain roll succeeds
    await t.clear(win);
    for (const x of [200, 260, 320]) await t.place(win, x, 200, { radius: 20 }); // One chain of 3
    await t.place(win, 700, 400, { radius: 20 });
    await t.click(win, 200, 200);
    await t.click(win, 700, 400);
    await t.sleep(600);
    t.equal(t.tooltip(), 'Desktop Bubbles: 4 popped', 'tooltip right away');
    await t.sleep(1200); // The menu line and the saved count update in a batch
    t.equal(t.menu().items[0].label, '4 popped', 'menu line');
    t.equal(t.savedSettings().popCount, 4, 'saved count');
  });

  test('large counts get thousands separators', async (t) => {
    const win = t.mainWindow();
    const { ipcMain } = require('electron');
    for (let i = 0; i < 1000; i++) ipcMain.emit('popped');
    await t.sleep(1200);
    t.equal(t.menu().items[0].label, '1,004 popped', 'menu line');
    await t.clear(win);
  });
};
