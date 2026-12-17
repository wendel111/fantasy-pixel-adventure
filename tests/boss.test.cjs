// Teste automatizado (Playwright). Uso: GAME_URL=http://localhost:8080/ node tests/boss.test.cjs
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080/';
const { chromium } = require('playwright');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const S = require('path').join(require('os').tmpdir(), 'fpa-');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message + '\n' + e.stack));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE + '?debug&level=3');
  await page.waitForFunction(() => window.__game && window.__game.player);
  await page.waitForTimeout(400);
  const ev = (fn, a) => page.evaluate(fn, a);
  const arena = await ev(() => { const g = window.__game; return { ...g.lvl.arena, trig: g.lvl.triggerX }; });
  console.log('arena', arena);
  await ev((a) => { const p = window.__game.player; p.body.reset(a.trig + 30, a.floorY - 14); }, arena);
  await page.waitForTimeout(500);
  let st = await ev(() => ({ started: window.__game.bossStarted, gate: window.__game.layer.getTileAt(window.__game.lvl.gates[0].col, 13)?.index, boss: window.__game.state.boss }));
  console.log('trigger', st);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: S + 'boss_intro.png' });
  const states = new Set();
  let shotSeen = false, wavesSeen = false;
  const t0 = Date.now();
  let lastShot = 0;
  while (Date.now() - t0 < 60000) {
    const s = await ev(() => {
      const g = window.__game; const b = g.boss; const p = g.player;
      p.invuln = Math.max(p.invuln, 0.5); g.state.hp = 3;
      const kinds = g.shots.getChildren().map(s => s.kind);
      return { state: b.state, hp: b.hp, x: b.x, y: b.y, phase: b.phase, kinds, finished: g.finished, portalHidden: g.portal.hidden, bossDefeated: g.bossDefeated };
    });
    states.add(s.state);
    if (s.kinds.includes('fireball')) shotSeen = true;
    if (s.kinds.includes('shockwave')) wavesSeen = true;
    if (s.state === 'stunned') {
      await ev((bx) => { const p = window.__game.player; p.body.reset(bx - 20, window.__game.lvl.arena.floorY - 14); p.facing = 1; }, s.x);
      if (Date.now() - lastShot > 380) { await page.keyboard.press('KeyX'); lastShot = Date.now(); }
      if (!states.has('shot-stun')) { states.add('shot-stun'); await page.screenshot({ path: S + 'boss_stunned.png' }); }
    }
    if (s.phase === 2 && !states.has('p2shot')) { states.add('p2shot'); await page.waitForTimeout(600); await page.screenshot({ path: S + 'boss_phase2.png' }); }
    if (s.bossDefeated && !s.portalHidden) break;
    await page.waitForTimeout(60);
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const fin = await ev(() => ({ defeated: window.__game.bossDefeated, portal: !window.__game.portal.hidden, score: window.__game.state.score, bossBar: window.__game.state.boss }));
  console.log('estados vistos:', [...states].join(','), '| bolas de fogo:', shotSeen, '| ondas:', wavesSeen, '| tempo:', secs + 's', fin);
  await page.waitForTimeout(800);
  await page.screenshot({ path: S + 'boss_dead.png' });
  // entra no portal
  await ev(() => { const g = window.__game; const p = g.player; p.body.reset(g.portal.x - 20, g.portal.y); });
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(2400);
  const lc = await ev(() => window.__phaser.scene.isActive('LevelComplete'));
  await page.screenshot({ path: S + 'victory.png' });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  const ending = await ev(() => window.__phaser.scene.isActive('Ending'));
  await page.screenshot({ path: S + 'ending.png' });
  const save = await ev(() => JSON.parse(localStorage.getItem('fantasy-pixel-adventure:save:v1')));
  ok(st.started && st.gate === 10, 'gatilho fecha o portão e inicia a batalha');
  ok(['hover', 'telegraph', 'slam', 'stunned', 'rise', 'dying', 'dead'].every((x) => states.has(x)), 'chefe percorre todos os estados do padrão de ataque');
  ok(states.has('p2shot'), 'chefe entra na fase 2');
  ok(shotSeen && wavesSeen, 'chefe usa bolas de fogo e ondas de choque');
  ok(fin.defeated && fin.portal && fin.bossBar === null, 'derrota do chefe libera o portal e remove a barra de vida');
  ok(lc && ending && save.gameCompleted, 'vitória final → tela de fim e jogo marcado como concluído');
  console.log(errors.join('\n') || 'sem erros de JS');
  await browser.close();
  if (typeof fails !== 'undefined' && fails) process.exit(1);
})();
