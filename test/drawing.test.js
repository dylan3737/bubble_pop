module.exports = (test) => {
  test('the canvas has one pixel per physical screen pixel', async (t) => {
    const [canvas, expected] = await t.page(t.mainWindow(), `[
      [canvas.width, canvas.height, ctx.getTransform().a],
      [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio), devicePixelRatio]
    ]`);
    t.equal(canvas, expected, 'canvas width, height and scale');
  });

  test('items move at the same speed at any frame rate', async (t) => {
    const [at60, at120] = await t.page(t.mainWindow(), `[1, 2].map((framesPer60th) => {
      const b = new Bubble();
      Object.assign(b, { x: 100, y: 100, speedX: 1, speedY: 2, wobbleAmp: 0 });
      for (let i = 0; i < 60 * framesPer60th; i++) b.update(1 / framesPer60th);
      return [Math.round(b.x), Math.round(b.y)];
    })`);
    t.equal(at60, [160, 220], 'position after a second at 60 frames per second');
    t.equal(at120, at60, 'position after a second at 120 frames per second');
  });
};
