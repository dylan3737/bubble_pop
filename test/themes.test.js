// Menu label -> the kind of item that theme spawns
const THEME_KINDS = {
  Ocean: 'bubble', Rainbow: 'bubble', Sunset: 'bubble', Forest: 'bubble', Candy: 'bubble', Soap: 'bubble',
  Popcorn: 'popcorn', Balloons: 'balloon', Fireworks: 'firework', Raindrops: 'raindrop', Snow: 'snow', Leaves: 'leaf'
};

module.exports = (test) => {
  test('every theme spawns its own kind of item, and draws without errors', async (t) => {
    const win = t.mainWindow();
    for (const [label, kind] of Object.entries(THEME_KINDS)) {
      await t.choose('Theme', label);
      t.equal(t.checked('Theme'), [label], 'checked theme');
      await t.clear(win);
      const kinds = await t.page(win, `(() => {
        for (let i = 0; i < 5; i++) { const b = new Bubble(); b.y = 200; bubbles.push(b); }
        return [...new Set(bubbles.map((b) => b.kind))];
      })()`);
      t.equal(kinds, [kind], `kinds spawned by ${label}`);
      await t.sleep(100); // A few frames of drawing; a drawing error would stop the loop
      t.assert(await t.page(win, 'bubbles.every((b) => b.y !== 200)'), `${label} items stopped moving`);
    }
  });

  test('Seasonal picks the theme for each month', async (t) => {
    await t.choose('Theme', 'Seasonal (changes with the month)');
    const byMonth = await t.page(t.mainWindow(), `(() => {
      const RealDate = Date;
      const kinds = [];
      for (let month = 0; month < 12; month++) {
        window.Date = class extends RealDate { getMonth() { return month; } };
        kinds.push(seasonalTheme().kind);
      }
      window.Date = RealDate;
      return kinds;
    })()`);
    t.equal(byMonth, ['snow', 'snow', 'raindrop', 'raindrop', 'raindrop', 'bubble', 'bubble', 'bubble',
      'leaf', 'leaf', 'leaf', 'snow'], 'theme kind for January through December');
  });

  test('switching themes recolors items of the same kind', async (t) => {
    const win = t.mainWindow();
    await t.choose('Theme', 'Ocean');
    await t.clear(win);
    for (let i = 0; i < 10; i++) await t.place(win, 50 + i * 40, 100);
    const before = await t.page(win, 'bubbles.map((b) => b.color)');
    await t.choose('Theme', 'Sunset');
    const after = await t.page(win, 'bubbles.map((b) => b.color)');
    t.assert(after.every((c, i) => c !== before[i]), 'bubbles kept their Ocean colors');
  });
};
