// Teste automatizado (Playwright). Uso: GAME_URL=http://localhost:8080/ node tests/moving-platforms.test.cjs
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080/';
const { chromium } = require('playwright');
let fails = 0;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  const ev = (fn, a) => page.evaluate(fn, a);
  for (const [lvl, label] of [[3, 'lava (fase 3)'], [2, 'abismo (fase 2)']]) {
    await page.goto(BASE + '?debug&level=' + lvl);
    await page.waitForFunction(() => window.__game && window.__game.player);
    await ev(() => { const g = window.__game; g.enemies.getChildren().forEach(e => e.destroy()); g.state.hp = 99; });
    // plataformas M e W do mesmo trecho
    const ids = await ev(() => { const ps = window.__game.platforms.getChildren(); const w = ps.findIndex(p => p.dir === -1 && p.axis === 'x'); let m = -1, best = 1e9; ps.forEach((p, i) => { if (p.axis === 'x' && i !== w && Math.abs(p.max - ps[w].min) < best) { best = Math.abs(p.max - ps[w].min); m = i; } }); return { m, w }; });
    // espera M no início do percurso e coloca o jogador sobre ela
    await page.waitForFunction((i) => { const p = window.__game.platforms.getChildren()[i]; return p.x <= p.min + 4 && p.dir === 1; }, ids.m, { polling: 'raf', timeout: 10000 });
    await ev((i) => { const g = window.__game; const p = g.platforms.getChildren()[i]; g.player.body.reset(p.x, p.body.top - 13); }, ids.m);
    // quando M chega ao fim do percurso, pula para a W
    await page.waitForFunction((i) => { const p = window.__game.platforms.getChildren()[i]; return p.x >= p.max - 10; }, ids.m, { polling: 'raf', timeout: 10000 });
    await ev((i) => { const g = window.__game; const p = g.platforms.getChildren()[i]; g.player.body.reset(p.body.right - 8, p.body.top - 13); }, ids.m);
    await page.keyboard.down('ArrowRight'); await page.keyboard.down('Space');
    await page.waitForTimeout(380); await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(150); await page.keyboard.up('Space');
    await page.waitForTimeout(400);
    let r = await ev((i) => { const g = window.__game; const w = g.platforms.getChildren()[i]; return { bottom: Math.round(g.player.body.bottom), wtop: Math.round(w.body.top), px: Math.round(g.player.x), wl: Math.round(w.body.left), wr: Math.round(w.body.right), hp: g.state.hp }; }, ids.w);
    const onW = Math.abs(r.bottom - r.wtop) <= 2 && r.px >= r.wl - 4 && r.px <= r.wr + 4 && r.hp === 99;
    if (!onW) fails++;
    console.log((onW ? 'PASS ' : 'FAIL ') + 'transferência M → W sobre ' + label, JSON.stringify(r));
  }
  await browser.close();
  if (typeof fails !== 'undefined' && fails) process.exit(1);
})();
