// The overlay lets clicks through except over a poppable item. These check that switch,
// which is what makes popping work after a miss and lets missed clicks reach other apps.
module.exports = (test) => {
  test('the overlay takes clicks only while the cursor is over an item', async (t) => {
    const win = t.mainWindow();
    await t.clear(win);
    await t.place(win, 300, 200, { radius: 30 });
    await t.hover(win, 300, 200);
    t.equal(await t.page(win, 'catchingClicks'), true, 'catching over the item');
    await t.hover(win, 600, 500);
    t.equal(await t.page(win, 'catchingClicks'), false, 'catching away from the item');
  });

  test('an item drifting out from under a still cursor releases the click', async (t) => {
    const win = t.mainWindow();
    await t.clear(win);
    await t.place(win, 300, 200, { radius: 30 });
    await t.hover(win, 300, 200);
    await t.page(win, 'bubbles[0].x = 700; 1');
    await t.sleep(100);
    t.equal(await t.page(win, 'catchingClicks'), false, 'catching after the item moved away');
  });

  test('hovering still works while another window is focused', async (t) => {
    // After a missed click another app is active and the page gets no mouse moves;
    // the app polls the cursor instead
    const { BrowserWindow } = require('electron');
    const other = new BrowserWindow({ width: 200, height: 200, x: 900, y: 500 });
    other.focus();
    await t.sleep(300);
    const win = t.mainWindow();
    await t.clear(win);
    await t.place(win, 300, 200, { radius: 30 });
    await t.hover(win, 300, 200);
    t.equal(await t.page(win, 'catchingClicks'), true, 'catching over the item with another window focused');
    await t.click(win, 300, 200);
    t.equal(await t.page(win, 'bubbles.length'), 0, 'items left after clicking');
    other.destroy();
  });
};
