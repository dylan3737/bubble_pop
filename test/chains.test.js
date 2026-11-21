// Makes every chance roll succeed (or fail) in the page, so chains are predictable
const alwaysChain = (t, win) => t.page(win, 'Math.random = () => 0; 1');
const neverChain = (t, win) => t.page(win, 'Math.random = () => 0.99; 1');

// Four items in a row, close enough to chain from one to the next
async function placeRow(t, win) {
  await t.clear(win);
  for (const x of [200, 260, 320, 380]) await t.place(win, x, 200, { radius: 20 });
}

module.exports = (test) => {
  test('a chain pops nearby items of the same kind', async (t) => {
    const win = t.mainWindow();
    await t.choose('Theme', 'Ocean');
    await alwaysChain(t, win);
    await placeRow(t, win);
    await t.click(win, 200, 200);
    await t.sleep(800);
    t.equal(await t.page(win, 'bubbles.length'), 0, 'items left after the chain');
  });

  test('items far away are not reached', async (t) => {
    const win = t.mainWindow();
    await placeRow(t, win);
    await t.place(win, 800, 500, { radius: 20 });
    await t.click(win, 200, 200);
    await t.sleep(800);
    t.equal(await t.page(win, 'bubbles.map((b) => b.x)'), [800], 'items left');
  });

  test('without a chain only the clicked item pops', async (t) => {
    const win = t.mainWindow();
    await neverChain(t, win);
    await placeRow(t, win);
    await t.click(win, 200, 200);
    await t.sleep(800);
    t.equal(await t.page(win, 'bubbles.length'), 3, 'items left');
  });

  test('turning Chain Reactions off stops chains', async (t) => {
    const win = t.mainWindow();
    await alwaysChain(t, win);
    t.menuItem('Chain Reactions').click();
    await t.sleep(100);
    await placeRow(t, win);
    await t.click(win, 200, 200);
    await t.sleep(800);
    t.equal(await t.page(win, 'bubbles.length'), 3, 'items left with chains off');
    t.menuItem('Chain Reactions').click();
    await t.sleep(100);
  });

  test('popcorn kernels only set off kernels', async (t) => {
    const win = t.mainWindow();
    await t.choose('Theme', 'Popcorn');
    await alwaysChain(t, win);
    await placeRow(t, win);
    await t.page(win, 'bubbles[3].pop(); 1'); // Make the last one popped popcorn already
    await t.page(win, 'Object.assign(bubbles[3], { x: 380, y: 200, speedY: 0, fallSpeed: 0 }); 1');
    await t.click(win, 200, 200);
    await t.sleep(800);
    const states = await t.page(win, 'bubbles.map((b) => b.popped)');
    t.equal(states, [true, true, true, true], 'every kernel popped and the popcorn was not eaten');
  });

  test('rain never chains', async (t) => {
    const win = t.mainWindow();
    await t.choose('Theme', 'Raindrops');
    await alwaysChain(t, win);
    await t.clear(win);
    for (const x of [200, 230, 260]) await t.place(win, x, 200);
    await t.click(win, 200, 200);
    await t.sleep(800);
    t.equal(await t.page(win, 'bubbles.length'), 2, 'raindrops left');
  });
};
