// Teste automatizado (Playwright). Uso: GAME_URL=http://localhost:8080/ node tests/jumps.test.cjs
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080/';
const { chromium } = require('playwright');
let fails = 0;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  const ev = (fn, a) => page.evaluate(fn, a);
  const load = async (lvl) => { await page.goto(BASE + '?debug&level=' + lvl); await page.waitForFunction(() => window.__game && window.__game.player); await page.waitForTimeout(300); await ev(() => { window.__game.enemies.getChildren().slice().forEach(e => e.destroy()); }); };
  // Anda para a direita a partir de startCol e pula quando o corpo chega à borda (edgeX).
  async function jumpTest(name, lvl, startCol, startRow, edgeX, expectBottom, minX, opts = {}) {
    await load(lvl);
    await ev(([c, r]) => { const p = window.__game.player; p.body.reset(c * 16 + 8, r * 16 - 12); p.body.setVelocity(0, 0); window.__game.state.hp = 99; }, [startCol, startRow]);
    await page.waitForTimeout(300);
    if (opts.waitFor) await page.waitForFunction(opts.waitFor, null, { timeout: 15000 });
    await page.keyboard.down('ArrowRight');
    // pula quando a borda direita do corpo alcança edgeX
    await page.waitForFunction((ex) => window.__game.player.body.right >= ex, edgeX, { polling: 'raf', timeout: 5000 });
    await page.keyboard.down('Space');
    if (opts.release) { await page.waitForTimeout(opts.release); await page.keyboard.up('ArrowRight'); }
    await page.waitForTimeout(opts.release ? 450 - opts.release : 450);
    await page.keyboard.up('Space');
    await page.waitForTimeout(opts.after || 250);
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(400);
    const r = await ev(() => { const p = window.__game.player; return { bottom: Math.round(p.body.bottom), x: Math.round(p.x), ground: p.onGround, hp: window.__game.state.hp }; });
    const pass = Math.abs(r.bottom - expectBottom) <= 1 && r.x >= minX && r.hp === 99;
    if (!pass) fails++;
    console.log((pass ? 'PASS ' : 'FAIL ') + name, JSON.stringify(r), 'esperado bottom', expectBottom, 'x>=', minX);
  }
  // Fase 1 — escalada até a gema (F6: offset 112)
  await jumpTest('F1: chão → plataforma r11', 1, 112, 14, 115 * 16 - 4, 176, 115 * 16, { release: 250 });
  await jumpTest('F1: plataforma r11 → r8', 1, 117, 11, 120 * 16 - 1, 128, 122 * 16, { after: 100 });
  await jumpTest('F1: plataforma r8 → r5 (gema)', 1, 123, 8, 126 * 16 - 1, 80, 127 * 16, { after: 50 });
  // Fase 1 — buracos de 3 tiles (F4: offset 66)
  await jumpTest('F1: pular buraco de 3 tiles', 1, 68, 14, 71 * 16 - 1, 224, 74 * 16);
  // Fase 2 — plataformas sobre o chão de espinhos (C8: offset 170)
  await jumpTest('F2: chão → 1ª plataforma sobre espinhos', 2, 170, 14, 173 * 16 - 6, 176, 173 * 16, { release: 250 });
  await jumpTest('F2: plataforma → plataforma (vão de 3)', 2, 174, 11, 176 * 16 - 1, 176, 179 * 16, { after: 0 });
  // Fase 2 — transferência entre plataformas móveis (C6: offset 118 = 22+24+24+24+24)
  await load(2);
  // Fase 3 — K5 (offset 98): r11 → r8 longa sobre espinhos
  await jumpTest('F3: plataforma r11 → plataforma longa r8', 3, 102, 11, 105 * 16 - 4, 128, 105 * 16, { after: 0 });
  await jumpTest('F3: plataforma longa r8 → r11 (passa espinhos)', 3, 113, 8, 115 * 16 - 1, 176, 117 * 16, { release: 420 });
  // Fase 3 — lava de 3 tiles (K2: offset 22)
  await jumpTest('F3: pular lava de 3 tiles', 3, 24, 14, 27 * 16 - 1, 224, 30 * 16);
  console.log(fails ? fails + ' FALHAS' : 'TODOS OS SALTOS OK');
  await browser.close();
  if (typeof fails !== 'undefined' && fails) process.exit(1);
})();
