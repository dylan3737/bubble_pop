// Counts how many items the page spawns in a few seconds at the current Amount
async function spawnedIn(t, win, ms) {
  await t.page(win, `bubbles.length = 0; spawning = true; window.__spawned = 0;
    if (!window.__counting) {
      const push = bubbles.push.bind(bubbles);
      bubbles.push = (...items) => { window.__spawned += items.length; return push(...items); };
      window.__counting = true;
    } 1`);
  await t.sleep(ms);
  return t.page(win, '__spawned');
}

module.exports = (test) => {
  test('Amount changes how many items spawn', async (t) => {
    const win = t.mainWindow();
    const counts = {};
    for (const amount of ['Few', 'Normal', 'Lots']) {
      await t.choose('Amount', amount);
      t.equal(t.checked('Amount'), [amount], 'checked amount');
      counts[amount] = await spawnedIn(t, win, 3000);
    }
    t.assert(counts.Few < counts.Normal && counts.Normal < counts.Lots,
      `expected Few < Normal < Lots, got ${JSON.stringify(counts)}`);
  });

  test('Sound Off plays nothing; Quiet lowers the volume', async (t) => {
    const win = t.mainWindow();
    await t.page(win, `window.__oscillators = 0;
      const create = audioCtx.createOscillator.bind(audioCtx);
      audioCtx.createOscillator = () => { window.__oscillators++; return create(); }; 1`);
    await t.choose('Sound', 'Off');
    t.equal(await t.page(win, 'masterGain.gain.value'), 0, 'gain with sound off');
    await t.page(win, 'SOUNDS.bubble(); 1');
    t.equal(await t.page(win, '__oscillators'), 0, 'oscillators created with sound off');
    await t.choose('Sound', 'Quiet');
    t.equal(Math.round(await t.page(win, 'masterGain.gain.value') * 100), 35, 'gain (%) on quiet');
    await t.page(win, 'SOUNDS.bubble(); 1');
    t.equal(await t.page(win, '__oscillators'), 1, 'oscillators created on quiet');
  });

  test('Chain Reactions toggle reaches the page', async (t) => {
    const win = t.mainWindow();
    t.menuItem('Chain Reactions').click();
    await t.sleep(100);
    t.equal(await t.page(win, 'chains'), false, 'chains in the page after turning off');
    t.menuItem('Chain Reactions').click();
    await t.sleep(100);
    t.equal(await t.page(win, 'chains'), true, 'chains in the page after turning on');
  });

  test('settings are saved', async (t) => {
    await t.choose('Theme', 'Snow');
    await t.choose('Amount', 'Lots');
    await t.choose('Sound', 'Quiet');
    const saved = t.savedSettings();
    t.equal([saved.theme, saved.amount, saved.volume], ['snow', 'lots', 0.35], 'saved theme, amount, volume');
  });
};
