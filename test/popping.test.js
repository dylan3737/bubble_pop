module.exports = (test) => {
  test('clicking a bubble pops it', async (t) => {
    const win = t.mainWindow();
    t.menuItem('Chain Reactions').click(); // Off, so each click pops exactly one item
    await t.choose('Theme', 'Ocean');
    await t.clear(win);
    await t.place(win, 300, 200, { radius: 25 });
    await t.click(win, 300, 200);
    t.equal(await t.page(win, 'bubbles.length'), 0, 'items left');
    t.assert(await t.page(win, 'particles.length') > 0, 'no splash particles');
  });

  test('a missed click pops nothing', async (t) => {
    const win = t.mainWindow();
    await t.clear(win);
    await t.place(win, 300, 200, { radius: 25 });
    await t.click(win, 500, 400);
    t.equal(await t.page(win, 'bubbles.length'), 1, 'items left');
  });

  test('popcorn pops into popcorn, then gets eaten', async (t) => {
    const win = t.mainWindow();
    await t.choose('Theme', 'Popcorn');
    await t.clear(win);
    await t.place(win, 300, 200);
    await t.click(win, 300, 200);
    t.equal(await t.page(win, 'bubbles.map((b) => b.popped)'), [true], 'after the first click');
    await t.page(win, 'Object.assign(bubbles[0], { x: 300, y: 200, speedY: 0, fallSpeed: 0 }); 1');
    await t.click(win, 300, 200);
    t.equal(await t.page(win, 'bubbles.length'), 0, 'items left after the second click');
  });

  test('Forest leaves burst into little leaves, autumn leaves into crumbs', async (t) => {
    const win = t.mainWindow();
    for (const [theme, crumb] of [['Forest', 'LeafCrumb'], ['Leaves', 'Particle']]) {
      await t.choose('Theme', theme);
      await t.clear(win);
      await t.place(win, 200, 200);
      // Read straight after the pop, before the crumbs fade
      const kinds = await t.page(win, 'popItem(bubbles[0]); [...new Set(particles.map((p) => p.constructor.name))]');
      t.equal(kinds, [crumb], `${theme} pop effect`);
    }
  });

  test('every other theme pops with an effect', async (t) => {
    const win = t.mainWindow();
    for (const theme of ['Balloons', 'Fireworks', 'Raindrops', 'Snow', 'Leaves']) {
      await t.choose('Theme', theme);
      await t.clear(win);
      await t.place(win, 300, 300);
      await t.click(win, 300, 300);
      t.equal(await t.page(win, 'bubbles.length'), 0, `${theme} items left`);
      t.assert(await t.page(win, 'particles.length') > 0, `${theme} made no pop effect`);
    }
  });
};
